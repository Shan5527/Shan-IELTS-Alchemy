export interface SupportedFormatOption {
  id: 'webm' | 'mp4';
  label: string;
  mimeType: string;
  extension: 'webm' | 'mp4';
}

const WEBM_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

const MP4_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
];

export function detectSupportedExportFormats(): SupportedFormatOption[] {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return [];
  }

  const formats: SupportedFormatOption[] = [];

  const webmMime = WEBM_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
  if (webmMime) {
    formats.push({
      id: 'webm',
      label: 'WebM (VP9/VP8 + Opus)',
      mimeType: webmMime,
      extension: 'webm',
    });
  }

  const mp4Mime = MP4_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
  if (mp4Mime) {
    formats.push({
      id: 'mp4',
      label: 'MP4 (Browser Native)',
      mimeType: mp4Mime,
      extension: 'mp4',
    });
  }

  return formats;
}

export interface VideoRecorderHandle {
  stopAndFinalize: () => Promise<Blob>;
  abort: () => void;
  mimeType: string;
}

/**
 * Wraps browser MediaRecorder combining a Canvas video stream and Web Audio stream.
 */
export function startCombinedRecording(
  canvas: HTMLCanvasElement,
  audioStream: MediaStream | null,
  fps: number,
  preferredMimeType?: string
): VideoRecorderHandle {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error(
      'Video export requires the MediaRecorder API, which is not supported in this browser. Try Chrome, Edge, or Firefox.'
    );
  }

  if (typeof canvas.captureStream !== 'function') {
    throw new Error(
      'This browser does not support Canvas.captureStream(), which is required for local video export.'
    );
  }

  const supported = detectSupportedExportFormats();
  const mimeType =
    preferredMimeType && MediaRecorder.isTypeSupported(preferredMimeType)
      ? preferredMimeType
      : supported[0]?.mimeType;

  if (!mimeType) {
    throw new Error(
      'No supported WebM or MP4 MediaRecorder video codec was detected in this browser.'
    );
  }

  const videoStream = canvas.captureStream(fps);
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  if (audioStream) {
    combinedTracks.push(...audioStream.getAudioTracks());
  }

  const combinedStream = new MediaStream(combinedTracks);
  const chunks: Blob[] = [];

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 6_000_000,
      audioBitsPerSecond: 128_000,
    });
  } catch {
    // Fallback without bitrate hints if browser rejects custom bitrates
    recorder = new MediaRecorder(combinedStream, { mimeType });
  }

  recorder.ondataavailable = (event: BlobEvent) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  let finalized = false;
  const stopTracks = () => {
    videoStream.getTracks().forEach((t) => t.stop());
    combinedStream.getTracks().forEach((t) => t.stop());
  };

  const stopAndFinalize = (): Promise<Blob> => {
    if (finalized) {
      return Promise.resolve(new Blob(chunks, { type: mimeType }));
    }
    return new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        finalized = true;
        stopTracks();
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size === 0) {
          reject(
            new Error(
              'The recorded video file was empty. Keep this tab active during generation and try again.'
            )
          );
          return;
        }
        resolve(blob);
      };

      recorder.onerror = () => {
        finalized = true;
        stopTracks();
        reject(new Error('MediaRecorder encountered an encoding error during export.'));
      };

      try {
        if (recorder.state !== 'inactive') {
          recorder.requestData();
          recorder.stop();
        } else {
          finalized = true;
          stopTracks();
          resolve(new Blob(chunks, { type: mimeType }));
        }
      } catch (err) {
        finalized = true;
        stopTracks();
        reject(
          err instanceof Error
            ? err
            : new Error('Failed to finalize video recording.')
        );
      }
    });
  };

  const abort = () => {
    if (finalized) return;
    finalized = true;
    try {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    } catch {
      // Ignore abort errors
    }
    stopTracks();
    chunks.length = 0;
  };

  // Start emitting chunks every 250ms so memory stays smooth and finalization is fast
  recorder.start(250);

  return {
    stopAndFinalize,
    abort,
    mimeType,
  };
}
