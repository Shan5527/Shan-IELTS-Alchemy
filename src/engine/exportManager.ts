import {
  isContentValid,
  validateContent,
  type AudioSettings,
  type CustomAudioAssets,
  type LexiContentState,
} from '../types/content';
import {
  VIDEO_SPECS,
  type ExportProgress,
  type GeneratedVideoResult,
} from '../types/scene';
import { buildTimeline, getFrameAtTime } from './timeline';
import { buildExportFilename } from './textLayout';
import { ensureEditorialFontsLoaded, SceneRenderer } from './sceneRenderer';
import { AudioMixerSession, prepareAudioBundle } from './audioMixer';
import {
  detectSupportedExportFormats,
  startCombinedRecording,
  type VideoRecorderHandle,
} from './videoRecorder';

export interface ExportJobOptions {
  content: LexiContentState;
  audioSettings: AudioSettings;
  customAudio: CustomAudioAssets;
  formatId?: 'webm' | 'mp4';
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Video generation was cancelled.', 'AbortError');
  }
}

/**
 * Orchestrates the complete local browser video export workflow:
 * validate -> prepare narration -> prepare music -> calculate timeline ->
 * initialize renderer -> record real-time synchronized canvas + Web Audio ->
 * finalize downloadable Blob.
 */
export async function runVideoExport(
  options: ExportJobOptions
): Promise<GeneratedVideoResult> {
  const { content, audioSettings, customAudio, formatId, signal, onProgress } =
    options;
  const startedAt = performance.now();

  const report = (
    stage: ExportProgress['stage'],
    stageLabel: string,
    percent: number,
    estimatedRemainingSec: number | null,
    currentSceneNumber = 1
  ) => {
    const elapsedSec = (performance.now() - startedAt) / 1000;
    onProgress({
      stage,
      stageLabel,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      elapsedSec,
      estimatedRemainingSec,
      currentSceneNumber,
    });
  };

  let audioSession: AudioMixerSession | null = null;
  let recorderHandle: VideoRecorderHandle | null = null;
  let rafId: number | null = null;

  const cleanup = async () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (recorderHandle) {
      recorderHandle.abort();
      recorderHandle = null;
    }
    if (audioSession) {
      await audioSession.dispose();
      audioSession = null;
    }
  };

  try {
    // 1. Validate content
    report('validating', 'Validating lesson content…', 2, null, 1);
    const errors = validateContent(content);
    if (!isContentValid(errors)) {
      const firstErr =
        errors.term || errors.meaning || errors.example || 'Missing required fields.';
      throw new Error(firstErr);
    }

    const formats = detectSupportedExportFormats();
    if (formats.length === 0) {
      throw new Error(
        'Your browser does not support WebM or MP4 video recording via MediaRecorder.'
      );
    }
    const chosenFormat =
      formats.find((f) => f.id === formatId) ?? formats[0];

    checkAborted(signal);

    // 2 & 3. Prepare audio session, narration & background music
    audioSession = new AudioMixerSession({ captureStream: true });
    report('preparing-narration', 'Preparing voice narration…', 6, null, 1);

    const bundle = await prepareAudioBundle(
      audioSession.getContext(),
      content,
      audioSettings,
      customAudio,
      (subStage) => {
        if (subStage === 'narration') {
          report('preparing-narration', 'Generating studio AI voice narration…', 7, null, 1);
        } else {
          report('preparing-music', 'Decoding background music…', 11, null, 1);
        }
      },
      signal
    );

    checkAborted(signal);

    // 4. Calculate synchronized master timeline
    report('calculating-timeline', 'Synchronizing 5-scene timeline…', 13, null, 1);
    const timeline = buildTimeline(content, {
      narrationSpeed: audioSettings.narrationSpeed,
      sceneAudioDurationsSec: bundle.sceneNarrationDurationsSec,
      customFullNarrationDurationSec: bundle.customFullNarrationDurationSec,
    });

    // 5. Initialize 1080x1920 renderer and guarantee fonts are loaded
    report(
      'initializing-renderer',
      'Loading typography & 1080×1920 canvas…',
      15,
      timeline.totalDurationSec,
      1
    );
    await ensureEditorialFontsLoaded();
    checkAborted(signal);

    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = VIDEO_SPECS.WIDTH;
    offscreenCanvas.height = VIDEO_SPECS.HEIGHT;
    const renderer = new SceneRenderer(offscreenCanvas);

    // Paint initial frame 0 BEFORE starting capture so there is zero black/blank flash
    renderer.renderAtTime(timeline, content, 0, false);

    // 6. Start combined MediaRecorder + Web Audio timeline
    const audioStream = audioSession.getCaptureStream();
    recorderHandle = startCombinedRecording(
      offscreenCanvas,
      audioStream,
      VIDEO_SPECS.FPS,
      chosenFormat.mimeType
    );

    const audioStartTime = await audioSession.startPlayback(
      bundle,
      timeline,
      audioSettings,
      {
        startOffsetSec: 0,
        monitorThroughSpeakers: false,
      }
    );

    const audioCtx = audioSession.getContext();
    const fallbackStartPerf = performance.now();
    const totalDurationSec = timeline.totalDurationSec;

    // 7. Frame-locked real-time rendering loop driven by master audio clock
    await new Promise<void>((resolve, reject) => {
      let lastReportPerf = 0;

      const onAbort = () => {
        reject(new DOMException('Video generation was cancelled.', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      const tick = () => {
        if (signal.aborted) {
          signal.removeEventListener('abort', onAbort);
          reject(new DOMException('Video generation was cancelled.', 'AbortError'));
          return;
        }

        // Prefer AudioContext clock for tight A/V sync, guarded by monotonic perf clock
        const audioElapsed = Math.max(0, audioCtx.currentTime - audioStartTime);
        const perfElapsed = Math.max(0, (performance.now() - fallbackStartPerf) / 1000);
        const currentSec =
          audioCtx.state === 'running' && audioElapsed > 0
            ? audioElapsed
            : perfElapsed;

        const clampedSec = Math.min(totalDurationSec, currentSec);
        renderer.renderAtTime(timeline, content, clampedSec, false);

        const now = performance.now();
        if (now - lastReportPerf >= 120 || clampedSec >= totalDurationSec) {
          lastReportPerf = now;
          const activeFrame = getFrameAtTime(timeline, clampedSec);
          const ratio = clampedSec / Math.max(0.001, totalDurationSec);
          const percent = 15 + ratio * 81; // 15% .. 96%
          const remaining = Math.max(0, totalDurationSec - clampedSec);
          report(
            'recording',
            `Rendering Scene ${activeFrame.scene.numberLabel} — ${activeFrame.scene.title}`,
            percent,
            remaining,
            activeFrame.scene.index + 1
          );
        }

        if (currentSec >= totalDurationSec) {
          signal.removeEventListener('abort', onAbort);
          resolve();
          return;
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    });

    // Hold final frame cleanly for ~180ms to ensure trailing frames flush to encoder
    renderer.renderAtTime(timeline, content, totalDurationSec, false);
    await new Promise((r) => setTimeout(r, 180));
    checkAborted(signal);

    // 8. Finalize recording
    report('finalizing', 'Finalizing video file…', 98, 0.5, 5);
    const activeRecorder = recorderHandle;
    recorderHandle = null;
    const blob = await activeRecorder.stopAndFinalize();

    if (audioSession) {
      await audioSession.dispose();
      audioSession = null;
    }

    const filename = buildExportFilename(content, chosenFormat.extension);
    const url = URL.createObjectURL(blob);

    report('complete', 'Video ready to download', 100, 0, 5);

    return {
      blob,
      url,
      filename,
      mimeType: activeRecorder.mimeType,
      sizeBytes: blob.size,
      durationSec: timeline.totalDurationSec,
      width: VIDEO_SPECS.WIDTH,
      height: VIDEO_SPECS.HEIGHT,
      fps: VIDEO_SPECS.FPS,
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}
