import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CustomAudioAssets } from '../types/content';
import { ensureEditorialFontsLoaded } from '../engine/sceneRenderer';
import type { StudioProject } from '../weekdaySeries/types';
import {
  buildStudioTimeline,
  getStudioFrameAtTime,
  type StudioTimelinePlan,
} from '../sceneEditor/sceneTimeline';
import { StudioCanvasRenderer } from './WeekdayTemplate';
import {
  prepareStudioAudioBundle,
  StudioAudioMixer,
} from './weekdayAudioMixer';

export interface StudioPreviewController {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  timeline: StudioTimelinePlan;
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

export function useStudioPreview(
  project: StudioProject,
  customAudio: CustomAudioAssets,
  isExporting: boolean
): StudioPreviewController {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<StudioCanvasRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioSessionRef = useRef<StudioAudioMixer | null>(null);
  const playAbortRef = useRef<AbortController | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPreparingAudio, setIsPreparingAudio] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [showSafeAreaGuide, setShowSafeAreaGuide] = useState(false);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [previewAudioError, setPreviewAudioError] = useState<string | null>(null);
  const [measuredSceneDurations, setMeasuredSceneDurations] = useState<
    Record<string, number>
  >({});

  const playStopBoundRef = useRef<number | null>(null);
  const playTimeRef = useRef(0);

  useEffect(() => {
    setMeasuredSceneDurations({});
  }, [
    project.seriesId,
    project.scenes,
    project.audioSettings.aiVoiceName,
    project.audioSettings.voiceTonePreset,
    project.audioSettings.narrationSpeed,
  ]);

  const timeline = useMemo(
    () =>
      buildStudioTimeline(project.scenes, {
        sceneAudioDurationsSec:
          project.audioSettings.narrationSource === 'ai-voice'
            ? measuredSceneDurations
            : undefined,
        customFullNarrationDurationSec:
          project.audioSettings.narrationSource === 'record'
            ? customAudio.recordedNarrationDuration || undefined
            : project.audioSettings.narrationSource === 'upload'
              ? customAudio.uploadedNarrationDuration || undefined
              : undefined,
      }),
    [
      project.scenes,
      project.audioSettings.narrationSource,
      measuredSceneDurations,
      customAudio.recordedNarrationDuration,
      customAudio.uploadedNarrationDuration,
    ]
  );

  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;

  const projectRef = useRef(project);
  projectRef.current = project;

  const safeAreaRef = useRef(showSafeAreaGuide);
  safeAreaRef.current = showSafeAreaGuide;

  const customAudioRef = useRef(customAudio);
  customAudioRef.current = customAudio;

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

  useEffect(() => {
    if (isExporting && (isPlaying || isPreparingAudio)) {
      stopPlaybackLoop();
    }
  }, [isExporting, isPlaying, isPreparingAudio, stopPlaybackLoop]);

  const paintFrameAt = useCallback((timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!rendererRef.current || rendererRef.current.getCanvas() !== canvas) {
      rendererRef.current = new StudioCanvasRenderer(canvas);
    }
    rendererRef.current.renderAtTime(
      timelineRef.current,
      projectRef.current,
      timeSec,
      safeAreaRef.current
    );
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      const clamped = Math.min(playTimeRef.current, timeline.totalDurationSec);
      playTimeRef.current = clamped;
      const idx = getStudioFrameAtTime(timeline, clamped).scene.index;
      setActiveSceneIndex(idx);
      paintFrameAt(clamped);
    }
  }, [project, timeline, showSafeAreaGuide, fontsLoaded, isPlaying, paintFrameAt]);

  // Initial settled pose on Scene 01 when switching weekday series
  useEffect(() => {
    const settle = Math.min(1.5, (timelineRef.current.scenes[0]?.durationSec ?? 4) * 0.45);
    playTimeRef.current = settle;
    setCurrentTimeSec(settle);
    setActiveSceneIndex(0);
    paintFrameAt(settle);
  }, [project.seriesId, paintFrameAt]);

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
      const activeProject = projectRef.current;
      const settings = activeProject.audioSettings;

      let audioCtxStart: number | null = null;
      let activeSession: StudioAudioMixer | null = null;

      try {
        if (settings.narrationEnabled || settings.musicEnabled) {
          setIsPreparingAudio(true);
          activeSession = new StudioAudioMixer({ captureStream: false });
          const bundle = await prepareStudioAudioBundle(
            activeSession.getContext(),
            activeProject.scenes,
            settings,
            customAudioRef.current,
            undefined,
            abortController.signal
          );

          if (abortController.signal.aborted) {
            await activeSession.dispose();
            return;
          }

          if (Object.keys(bundle.sceneNarrationDurationsSec).length > 0) {
            setMeasuredSceneDurations(bundle.sceneNarrationDurationsSec);
            activeTimeline = buildStudioTimeline(activeProject.scenes, {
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
            { startOffsetSec: clampedStart, monitorThroughSpeakers: true }
          );
          audioSessionRef.current = activeSession;
        }
      } catch (err) {
        if (activeSession) await activeSession.dispose();
        if (abortController.signal.aborted) return;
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
      setActiveSceneIndex(getStudioFrameAtTime(activeTimeline, clampedStart).scene.index);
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
        const activeFrame = getStudioFrameAtTime(timelineRef.current, frameTime);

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
      const ts = Math.min(
        scene.endSec - 0.15,
        scene.startSec + Math.min(1.5, scene.durationSec * 0.45)
      );
      playTimeRef.current = ts;
      setCurrentTimeSec(ts);
      setActiveSceneIndex(sceneIndex);
      paintFrameAt(ts);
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
      void startPlaybackFrom(atEnd ? 0 : playTimeRef.current, null);
    }
  }, [isPlaying, isPreparingAudio, startPlaybackFrom, stopPlaybackLoop]);

  const pause = useCallback(() => stopPlaybackLoop(), [stopPlaybackLoop]);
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
