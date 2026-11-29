import type { CustomAudioAssets } from '../types/content';
import {
  VIDEO_SPECS,
  type ExportProgress,
  type GeneratedVideoResult,
} from '../types/scene';
import { ensureEditorialFontsLoaded } from '../engine/sceneRenderer';
import {
  detectSupportedExportFormats,
  startCombinedRecording,
  type VideoRecorderHandle,
} from '../engine/videoRecorder';
import {
  buildStudioExportFilename,
  buildStudioTimeline,
  getStudioFrameAtTime,
  validateStudioProject,
} from '../sceneEditor/sceneTimeline';
import type { StudioProject } from '../weekdaySeries/types';
import { StudioCanvasRenderer } from './WeekdayTemplate';
import {
  prepareStudioAudioBundle,
  StudioAudioMixer,
} from './weekdayAudioMixer';

export interface StudioExportOptions {
  project: StudioProject;
  customAudio: CustomAudioAssets;
  formatId?: 'mp4' | 'webm';
  signal: AbortSignal;
  onProgress: (progress: ExportProgress) => void;
}

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new DOMException('Video generation was cancelled.', 'AbortError');
  }
}

export async function runStudioVideoExport(
  options: StudioExportOptions
): Promise<GeneratedVideoResult> {
  const { project, customAudio, formatId, signal, onProgress } = options;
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

  let audioSession: StudioAudioMixer | null = null;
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
    report('validating', 'Validating project & scenes…', 2, null, 1);
    const validationErr = validateStudioProject(project);
    if (validationErr) throw new Error(validationErr);

    const formats = detectSupportedExportFormats();
    if (formats.length === 0) {
      throw new Error(
        'This browser does not support local MediaRecorder video encoding (MP4/WebM).'
      );
    }
    // Prefer MP4 when requested & supported, otherwise fallback gracefully
    const chosenFormat =
      formats.find((f) => f.id === (formatId ?? 'mp4')) ??
      formats.find((f) => f.id === 'mp4') ??
      formats[0];

    checkAborted(signal);

    audioSession = new StudioAudioMixer({ captureStream: true });
    report('preparing-narration', 'Preparing voice narration…', 6, null, 1);

    const bundle = await prepareStudioAudioBundle(
      audioSession.getContext(),
      project.scenes,
      project.audioSettings,
      customAudio,
      (subStage) => {
        if (subStage === 'narration') {
          report('preparing-narration', 'Generating studio AI voice narration…', 8, null, 1);
        } else {
          report('preparing-music', 'Decoding background music…', 11, null, 1);
        }
      },
      signal
    );

    checkAborted(signal);

    report('calculating-timeline', 'Synchronizing scenes & subtitles…', 13, null, 1);
    const timeline = buildStudioTimeline(project.scenes, {
      sceneAudioDurationsSec: bundle.sceneNarrationDurationsSec,
      customFullNarrationDurationSec: bundle.customFullNarrationDurationSec,
    });

    report(
      'initializing-renderer',
      'Loading typography & 1080×1920 studio canvas…',
      15,
      timeline.totalDurationSec,
      1
    );
    await ensureEditorialFontsLoaded();
    checkAborted(signal);

    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = VIDEO_SPECS.WIDTH;
    offscreenCanvas.height = VIDEO_SPECS.HEIGHT;
    const renderer = new StudioCanvasRenderer(offscreenCanvas);
    renderer.renderAtTime(timeline, project, 0, false);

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
      project.audioSettings,
      { startOffsetSec: 0, monitorThroughSpeakers: false }
    );

    const audioCtx = audioSession.getContext();
    const fallbackStartPerf = performance.now();
    const totalDurationSec = timeline.totalDurationSec;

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

        const audioElapsed = Math.max(0, audioCtx.currentTime - audioStartTime);
        const perfElapsed = Math.max(0, (performance.now() - fallbackStartPerf) / 1000);
        const currentSec =
          audioCtx.state === 'running' && audioElapsed > 0 ? audioElapsed : perfElapsed;

        const clampedSec = Math.min(totalDurationSec, currentSec);
        renderer.renderAtTime(timeline, project, clampedSec, false);

        const now = performance.now();
        if (now - lastReportPerf >= 120 || clampedSec >= totalDurationSec) {
          lastReportPerf = now;
          const activeFrame = getStudioFrameAtTime(timeline, clampedSec);
          const ratio = clampedSec / Math.max(0.001, totalDurationSec);
          report(
            'recording',
            `Rendering Scene ${activeFrame.scene.numberLabel} — ${activeFrame.scene.title}`,
            15 + ratio * 81,
            Math.max(0, totalDurationSec - clampedSec),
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

    renderer.renderAtTime(timeline, project, totalDurationSec, false);
    await new Promise((r) => setTimeout(r, 180));
    checkAborted(signal);

    report('finalizing', 'Finalizing video file…', 98, 0.5, timeline.scenes.length);
    const activeRecorder = recorderHandle;
    recorderHandle = null;
    const blob = await activeRecorder.stopAndFinalize();

    if (audioSession) {
      await audioSession.dispose();
      audioSession = null;
    }

    const filename = buildStudioExportFilename(project, chosenFormat.extension);
    const url = URL.createObjectURL(blob);

    report('complete', 'Video ready to download', 100, 0, timeline.scenes.length);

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
