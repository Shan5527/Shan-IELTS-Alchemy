import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AudioSettings,
  CustomAudioAssets,
  LexiContentState,
} from '../types/content';
import type { SceneId, TimelinePlan } from '../types/scene';
import { buildTimeline, getFrameAtTime } from '../engine/timeline';
import { ensureEditorialFontsLoaded, SceneRenderer } from '../engine/sceneRenderer';
import { AudioMixerSession, prepareAudioBundle } from '../engine/audioMixer';

export interface VideoPreviewController {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  timeline: TimelinePlan;
  isPlaying: boolean;
  isPreparingAudio: boolean;
  currentTimeSec: number;
  activeSceneIndex: number;
  showSafeAreaGuide: boolean;
  previewAudioError: string | null;
  setShowSafeAreaGuide: (show: boolean) => void;
  selectScene: (sceneIndex: number) => void;
  previewSingleScene: (sceneIndex: number) => void;
  togglePlay: () => void;
  pause: () => void;
  restart: () => void;
}

/**
 * Manages the live 1080x1920 Canvas preview using the exact same rendering engine
 * and Web Audio mixing pipeline as the final exported video.
 */
export function useVideoPreview(
  content: LexiContentState,
  audioSettings: AudioSettings,
  customAudio: CustomAudioAssets,
  isExporting: boolean
): VideoPreviewController {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<SceneRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioSessionRef = useRef<AudioMixerSession | null>(null);
  const playAbortRef = useRef<AbortController | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPreparingAudio, setIsPreparingAudio] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [showSafeAreaGuide, setShowSafeAreaGuide] = useState(false);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [previewAudioError, setPreviewAudioError] = useState<string | null>(null);
  const [measuredSceneDurations, setMeasuredSceneDurations] = useState<
    Partial<Record<SceneId, number>>
  >({});

  const playStopBoundRef = useRef<number | null>(null);
  const playTimeRef = useRef(0);

  // Reset measured audio durations when content or speed changes
  useEffect(() => {
    setMeasuredSceneDurations({});
  }, [content, audioSettings.aiVoiceName, audioSettings.voiceTonePreset, audioSettings.narrationSpeed]);

  const timeline = useMemo(
    () =>
      buildTimeline(content, {
        narrationSpeed: audioSettings.narrationSpeed,
        sceneAudioDurationsSec:
          audioSettings.narrationSource === 'ai-voice'
            ? measuredSceneDurations
            : undefined,
        customFullNarrationDurationSec:
          audioSettings.narrationSource === 'record'
            ? customAudio.recordedNarrationDuration || undefined
            : audioSettings.narrationSource === 'upload'
              ? customAudio.uploadedNarrationDuration || undefined
              : undefined,
      }),
    [
      content,
      audioSettings.narrationSpeed,
      audioSettings.narrationSource,
      measuredSceneDurations,
      customAudio.recordedNarrationDuration,
      customAudio.uploadedNarrationDuration,
    ]
  );

  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;

  const contentRef = useRef(content);
  contentRef.current = content;

  const safeAreaRef = useRef(showSafeAreaGuide);
  safeAreaRef.current = showSafeAreaGuide;

  const audioSettingsRef = useRef(audioSettings);
  audioSettingsRef.current = audioSettings;

  const customAudioRef = useRef(customAudio);
  customAudioRef.current = customAudio;

  // Load locally bundled fonts + institutional logo once
  useEffect(() => {
    let active = true;
    ensureEditorialFontsLoaded().then(() => {
      if (active) setFontsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const stopPlaybackLoop = useCallback(() => {
    if (playAbortRef.current) {
      playAbortRef.current.abort();
      playAbortRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioSessionRef.current) {
      void audioSessionRef.current.dispose();
      audioSessionRef.current = null;
    }
    setIsPreparingAudio(false);
    setIsPlaying(false);
  }, []);

  // Automatically pause live preview when export starts
  useEffect(() => {
    if (isExporting && (isPlaying || isPreparingAudio)) {
      stopPlaybackLoop();
    }
  }, [isExporting, isPlaying, isPreparingAudio, stopPlaybackLoop]);

  const paintFrameAt = useCallback((timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!rendererRef.current || rendererRef.current.getCanvas() !== canvas) {
      rendererRef.current = new SceneRenderer(canvas);
    }
    rendererRef.current.renderAtTime(
      timelineRef.current,
      contentRef.current,
      timeSec,
      safeAreaRef.current
    );
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      const clamped = Math.min(playTimeRef.current, timeline.totalDurationSec);
      playTimeRef.current = clamped;
      paintFrameAt(clamped);
    }
  }, [content, timeline, showSafeAreaGuide, fontsLoaded, isPlaying, paintFrameAt]);

  // Initial settled pose on Scene 01
  useEffect(() => {
    const initialSettle = 1.65;
    playTimeRef.current = initialSettle;
    setCurrentTimeSec(initialSettle);
    setActiveSceneIndex(0);
    paintFrameAt(initialSettle);
  }, [paintFrameAt]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopPlaybackLoop();
    };
  }, [stopPlaybackLoop]);

  const startPlaybackFrom = useCallback(
    async (startSec: number, endSecLimit: number | null) => {
      stopPlaybackLoop();
      setPreviewAudioError(null);

      const abortController = new AbortController();
      playAbortRef.current = abortController;

      let activeTimeline = timelineRef.current;
      const settings = audioSettingsRef.current;

      let audioCtxStart: number | null = null;
      let activeSession: AudioMixerSession | null = null;

      try {
        if (settings.narrationEnabled || settings.musicEnabled) {
          setIsPreparingAudio(true);
          activeSession = new AudioMixerSession({ captureStream: false });
          const bundle = await prepareAudioBundle(
            activeSession.getContext(),
            contentRef.current,
            settings,
            customAudioRef.current,
            undefined,
            abortController.signal
          );

          if (abortController.signal.aborted) {
            await activeSession.dispose();
            return;
          }

          // Recompute exact audio-synced timeline if AI voice returned measured scene durations
          if (Object.keys(bundle.sceneNarrationDurationsSec).length > 0) {
            setMeasuredSceneDurations(bundle.sceneNarrationDurationsSec);
            activeTimeline = buildTimeline(contentRef.current, {
              narrationSpeed: settings.narrationSpeed,
              sceneAudioDurationsSec: bundle.sceneNarrationDurationsSec,
            });
            timelineRef.current = activeTimeline;
          }

          const clampedStart = Math.max(
            0,
            Math.min(activeTimeline.totalDurationSec - 0.05, startSec)
          );
          audioCtxStart = await activeSession.startPlayback(
            bundle,
            activeTimeline,
            settings,
            {
              startOffsetSec: clampedStart,
              monitorThroughSpeakers: true,
            }
          );
          audioSessionRef.current = activeSession;
        }
      } catch (err) {
        if (activeSession) {
          await activeSession.dispose();
        }
        if (abortController.signal.aborted) {
          return;
        }
        setPreviewAudioError(
          err instanceof Error ? err.message : 'Preview audio could not start.'
        );
      } finally {
        if (!abortController.signal.aborted) {
          setIsPreparingAudio(false);
        }
      }

      if (abortController.signal.aborted) return;

      const clampedStart = Math.max(
        0,
        Math.min(activeTimeline.totalDurationSec - 0.05, startSec)
      );
      const stopAtSec =
        endSecLimit !== null
          ? Math.min(activeTimeline.totalDurationSec, endSecLimit)
          : activeTimeline.totalDurationSec;

      playTimeRef.current = clampedStart;
      playStopBoundRef.current = stopAtSec;
      setCurrentTimeSec(clampedStart);
      setActiveSceneIndex(getFrameAtTime(activeTimeline, clampedStart).scene.index);
      setIsPlaying(true);

      const wallStart = performance.now();
      let lastUiUpdate = 0;

      const loop = () => {
        if (abortController.signal.aborted) return;

        const now = performance.now();
        let elapsed = (now - wallStart) / 1000;
        if (
          audioSessionRef.current &&
          audioCtxStart !== null &&
          audioSessionRef.current.getContext().state === 'running'
        ) {
          const ctxElapsed =
            audioSessionRef.current.getContext().currentTime - audioCtxStart;
          if (ctxElapsed >= 0) elapsed = ctxElapsed;
        }

        const currentSec = clampedStart + elapsed;
        const limit = playStopBoundRef.current ?? timelineRef.current.totalDurationSec;
        const frameTime = Math.min(limit, currentSec);
        playTimeRef.current = frameTime;

        paintFrameAt(frameTime);

        const activeFrame = getFrameAtTime(timelineRef.current, frameTime);

        if (now - lastUiUpdate >= 100 || frameTime >= limit) {
          lastUiUpdate = now;
          setCurrentTimeSec(frameTime);
          setActiveSceneIndex(activeFrame.scene.index);
        }

        if (currentSec >= limit) {
          stopPlaybackLoop();
          return;
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
    },
    [paintFrameAt, stopPlaybackLoop]
  );

  const selectScene = useCallback(
    (sceneIndex: number) => {
      stopPlaybackLoop();
      const scene = timelineRef.current.scenes[sceneIndex];
      if (!scene) return;
      const previewTimestamp = Math.min(
        scene.endSec - 0.25,
        scene.startSec + Math.min(1.8, scene.durationSec * 0.45)
      );
      playTimeRef.current = previewTimestamp;
      setCurrentTimeSec(previewTimestamp);
      setActiveSceneIndex(sceneIndex);
      paintFrameAt(previewTimestamp);
    },
    [paintFrameAt, stopPlaybackLoop]
  );

  const previewSingleScene = useCallback(
    (sceneIndex: number) => {
      const scene = timelineRef.current.scenes[sceneIndex];
      if (!scene) return;
      void startPlaybackFrom(scene.startSec, scene.endSec);
    },
    [startPlaybackFrom]
  );

  const togglePlay = useCallback(() => {
    if (isPlaying || isPreparingAudio) {
      stopPlaybackLoop();
    } else {
      const tl = timelineRef.current;
      const atEnd = playTimeRef.current >= tl.totalDurationSec - 0.15;
      const startFrom = atEnd ? 0 : playTimeRef.current;
      void startPlaybackFrom(startFrom, null);
    }
  }, [isPlaying, isPreparingAudio, startPlaybackFrom, stopPlaybackLoop]);

  const pause = useCallback(() => {
    stopPlaybackLoop();
  }, [stopPlaybackLoop]);

  const restart = useCallback(() => {
    void startPlaybackFrom(0, null);
  }, [startPlaybackFrom]);

  return {
    canvasRef,
    timeline,
    isPlaying,
    isPreparingAudio,
    currentTimeSec,
    activeSceneIndex,
    showSafeAreaGuide,
    previewAudioError,
    setShowSafeAreaGuide,
    selectScene,
    previewSingleScene,
    togglePlay,
    pause,
    restart,
  };
}
