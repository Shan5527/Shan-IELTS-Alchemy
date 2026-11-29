export interface RecordedAudioResult {
  blob: Blob;
  url: string;
  durationSec: number;
}

export class VoiceRecorder {
  private mediaStream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;

  public static isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  public async start(): Promise<void> {
    if (!VoiceRecorder.isSupported()) {
      throw new Error(
        'Microphone recording is not supported in this browser. You can use the built-in local voice or upload an audio file instead.'
      );
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone access was denied. Please allow microphone permission or upload an audio file.'
          : 'Unable to access a microphone on this device. You can upload an audio file or use the built-in local voice.';
      throw new Error(msg);
    }

    const mimeCandidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    const mimeType =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

    this.chunks = [];
    this.recorder = mimeType
      ? new MediaRecorder(this.mediaStream, { mimeType })
      : new MediaRecorder(this.mediaStream);

    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    this.startedAt = performance.now();
    this.recorder.start(100);
  }

  public async stop(): Promise<RecordedAudioResult> {
    if (!this.recorder) {
      throw new Error('No active microphone recording to stop.');
    }

    const recorder = this.recorder;
    const elapsedSec = Math.max(0.2, (performance.now() - this.startedAt) / 1000);

    return new Promise<RecordedAudioResult>((resolve, reject) => {
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(this.chunks, { type: mimeType });
        this.cleanupTracks();
        if (blob.size === 0) {
          reject(new Error('Recorded audio was empty. Please try recording again.'));
          return;
        }
        const url = URL.createObjectURL(blob);
        resolve({
          blob,
          url,
          durationSec: Number(elapsedSec.toFixed(2)),
        });
      };

      recorder.onerror = () => {
        this.cleanupTracks();
        reject(new Error('An error occurred while recording audio.'));
      };

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    });
  }

  public cancel(): void {
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // Ignore cancel teardown error
    }
    this.cleanupTracks();
  }

  private cleanupTracks(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    this.recorder = null;
    this.chunks = [];
  }
}

export async function decodeBlobToAudioBuffer(
  audioCtx: BaseAudioContext,
  blob: Blob
): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  return audioCtx.decodeAudioData(arrayBuffer.slice(0));
}
