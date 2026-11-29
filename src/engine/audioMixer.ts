import type {
  AudioSettings,
  CustomAudioAssets,
  LexiContentState,
} from '../types/content';
import type { SceneId, TimelinePlan } from '../types/scene';
import { buildNarrationScripts, type SceneNarrationScripts } from './timeline';
import {
  decodeSceneWavBuffers,
  fetchAiSceneNarrations,
} from '../audio/ttsEngine';
import { decodeBlobToAudioBuffer } from '../audio/voiceRecorder';

export interface PreparedAudioBundle {
  narrationByScene: Partial<Record<SceneId, AudioBuffer>>;
  fullNarrationBuffer: AudioBuffer | null;
  musicBuffer: AudioBuffer | null;
  sceneNarrationDurationsSec: Partial<Record<SceneId, number>>;
  customFullNarrationDurationSec?: number;
}

/**
 * Prepares all Web Audio AudioBuffers needed for synchronized playback or export.
 * Never substitutes synthetic noise or silence when enabled narration/music is missing.
 */
export async function prepareAudioBundle(
  audioCtx: BaseAudioContext,
  content: LexiContentState,
  audioSettings: AudioSettings,
  customAudio: CustomAudioAssets,
  onStage?: (stage: 'narration' | 'music') => void,
  signal?: AbortSignal
): Promise<PreparedAudioBundle> {
  const narrationByScene: Partial<Record<SceneId, AudioBuffer>> = {};
  let fullNarrationBuffer: AudioBuffer | null = null;
  const sceneNarrationDurationsSec: Partial<Record<SceneId, number>> = {};
  let customFullNarrationDurationSec: number | undefined;

  const speed = Math.max(0.85, Math.min(1.2, audioSettings.narrationSpeed || 1.0));

  if (audioSettings.narrationEnabled) {
    onStage?.('narration');
    if (audioSettings.narrationSource === 'ai-voice') {
      const scripts: SceneNarrationScripts = buildNarrationScripts(content);
      const cached = await fetchAiSceneNarrations(
        scripts,
        audioSettings.aiVoiceName,
        audioSettings.voiceTonePreset,
        signal
      );
      const decoded = await decodeSceneWavBuffers(audioCtx, cached);
      (Object.keys(decoded) as SceneId[]).forEach((sceneId) => {
        narrationByScene[sceneId] = decoded[sceneId];
        sceneNarrationDurationsSec[sceneId] = decoded[sceneId].duration / speed;
      });
    } else if (audioSettings.narrationSource === 'record') {
      if (!customAudio.recordedNarrationBlob) {
        throw new Error(
          'Narration is set to "Record Mic", but no voice recording exists yet. Record your narration or switch to AI Studio Voice.'
        );
      }
      fullNarrationBuffer = await decodeBlobToAudioBuffer(
        audioCtx,
        customAudio.recordedNarrationBlob
      );
      customFullNarrationDurationSec = fullNarrationBuffer.duration;
    } else if (audioSettings.narrationSource === 'upload') {
      if (!customAudio.uploadedNarrationFile) {
        throw new Error(
          'Narration is set to "Upload Audio", but no MP3/WAV file has been selected yet. Upload a narration file or switch to AI Studio Voice.'
        );
      }
      fullNarrationBuffer = await decodeBlobToAudioBuffer(
        audioCtx,
        customAudio.uploadedNarrationFile
      );
      customFullNarrationDurationSec = fullNarrationBuffer.duration;
    }
  }

  let musicBuffer: AudioBuffer | null = null;
  if (audioSettings.musicEnabled) {
    onStage?.('music');
    if (!customAudio.uploadedMusicFile) {
      throw new Error(
        'Background music is enabled, but no music file has been uploaded yet. Upload a royalty-free MP3/WAV track or turn Background Music off.'
      );
    }
    musicBuffer = await decodeBlobToAudioBuffer(
      audioCtx,
      customAudio.uploadedMusicFile
    );
  }

  return {
    narrationByScene,
    fullNarrationBuffer,
    musicBuffer,
    sceneNarrationDurationsSec,
    customFullNarrationDurationSec,
  };
}

export class AudioMixerSession {
  private readonly audioCtx: AudioContext;
  private readonly destinationNode: MediaStreamAudioDestinationNode | null;
  private readonly activeSources: AudioBufferSourceNode[] = [];
  private disposed = false;

  constructor(options: { captureStream: boolean }) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Web Audio API is not supported in this browser.');
    }
    this.audioCtx = new AudioCtx();
    this.destinationNode = options.captureStream
      ? this.audioCtx.createMediaStreamDestination()
      : null;
  }

  public getContext(): AudioContext {
    return this.audioCtx;
  }

  public getCaptureStream(): MediaStream | null {
    return this.destinationNode ? this.destinationNode.stream : null;
  }

  /**
   * Schedules narration and background music starting at audioCtx.currentTime
   * for offsetSec..timeline.totalDurationSec.
   */
  public async startPlayback(
    bundle: PreparedAudioBundle,
    timeline: TimelinePlan,
    settings: AudioSettings,
    options: {
      startOffsetSec?: number;
      monitorThroughSpeakers?: boolean;
    } = {}
  ): Promise<number> {
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    const offsetSec = Math.max(0, options.startOffsetSec ?? 0);
    const remainingSec = Math.max(0.05, timeline.totalDurationSec - offsetSec);
    const startAt = this.audioCtx.currentTime + 0.04;
    const speed = Math.max(0.85, Math.min(1.2, settings.narrationSpeed || 1.0));

    const masterGain = this.audioCtx.createGain();
    masterGain.gain.setValueAtTime(1.0, startAt);

    if (this.destinationNode) {
      masterGain.connect(this.destinationNode);
    }
    if (options.monitorThroughSpeakers) {
      masterGain.connect(this.audioCtx.destination);
    }

    // Silent keep-alive floor during MediaRecorder capture so audio track stays continuous
    if (this.destinationNode) {
      const keepAlive = this.audioCtx.createOscillator();
      const keepGain = this.audioCtx.createGain();
      keepGain.gain.setValueAtTime(0.00001, startAt);
      keepAlive.connect(keepGain);
      keepGain.connect(masterGain);
      keepAlive.start(startAt);
      keepAlive.stop(startAt + remainingSec + 0.15);
    }

    // 1. Schedule Voice Narration
    if (settings.narrationEnabled && settings.voiceVolume > 0) {
      const voiceGain = this.audioCtx.createGain();
      voiceGain.gain.setValueAtTime(settings.voiceVolume, startAt);
      voiceGain.connect(masterGain);

      if (bundle.fullNarrationBuffer) {
        if (offsetSec < bundle.fullNarrationBuffer.duration) {
          const src = this.audioCtx.createBufferSource();
          src.buffer = bundle.fullNarrationBuffer;
          src.connect(voiceGain);
          const playDur = Math.min(
            remainingSec,
            bundle.fullNarrationBuffer.duration - offsetSec
          );
          src.start(startAt, offsetSec, Math.max(0.01, playDur));
          this.activeSources.push(src);
        }
      } else {
        for (const scene of timeline.scenes) {
          const buf = bundle.narrationByScene[scene.id];
          if (!buf) continue;

          const effectiveDur = buf.duration / speed;
          // 0.25s breathing lead-in per scene
          const clipStartOnTimeline = scene.startSec + 0.25;
          const clipEndOnTimeline = clipStartOnTimeline + effectiveDur;

          if (clipEndOnTimeline <= offsetSec) continue;

          const src = this.audioCtx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.setValueAtTime(speed, startAt);
          src.connect(voiceGain);

          if (clipStartOnTimeline >= offsetSec) {
            const when = startAt + (clipStartOnTimeline - offsetSec);
            const maxTimelineDur = Math.max(
              0.01,
              timeline.totalDurationSec - clipStartOnTimeline
            );
            src.start(when, 0, Math.min(buf.duration, maxTimelineDur * speed));
          } else {
            const timelineInnerOffset = offsetSec - clipStartOnTimeline;
            const bufferInnerOffset = timelineInnerOffset * speed;
            const remainingBufDur = Math.max(0.01, buf.duration - bufferInnerOffset);
            src.start(startAt, bufferInnerOffset, remainingBufDur);
          }
          this.activeSources.push(src);
        }
      }
    }

    // 2. Schedule Uploaded Background Music with Fade-in, Fade-out & Looping
    if (settings.musicEnabled && bundle.musicBuffer && settings.musicVolume > 0) {
      const musicGain = this.audioCtx.createGain();
      const targetVol = settings.musicVolume;
      const fadeIn = Math.min(settings.musicFadeInSec, timeline.totalDurationSec * 0.4);
      const fadeOut = Math.min(settings.musicFadeOutSec, timeline.totalDurationSec * 0.45);

      const endAt = startAt + remainingSec;
      const musicStartVol =
        offsetSec < fadeIn && fadeIn > 0.05
          ? targetVol * (offsetSec / fadeIn)
          : targetVol;

      musicGain.gain.setValueAtTime(Math.max(0.0001, musicStartVol), startAt);

      if (offsetSec < fadeIn && fadeIn > 0.05) {
        musicGain.gain.linearRampToValueAtTime(
          targetVol,
          startAt + (fadeIn - offsetSec)
        );
      }

      const fadeOutTimelineStart = Math.max(0, timeline.totalDurationSec - fadeOut);
      if (fadeOut > 0.05 && fadeOutTimelineStart > offsetSec) {
        const fadeOutAt = startAt + (fadeOutTimelineStart - offsetSec);
        musicGain.gain.setValueAtTime(targetVol, fadeOutAt);
        musicGain.gain.linearRampToValueAtTime(0.0001, endAt);
      } else if (fadeOut > 0.05) {
        musicGain.gain.linearRampToValueAtTime(0.0001, endAt);
      }

      musicGain.connect(masterGain);

      const musicSrc = this.audioCtx.createBufferSource();
      musicSrc.buffer = bundle.musicBuffer;
      musicSrc.loop = settings.musicLoop;
      musicSrc.connect(musicGain);

      const bufOffset = settings.musicLoop
        ? offsetSec % Math.max(0.1, bundle.musicBuffer.duration)
        : offsetSec;

      if (settings.musicLoop || bufOffset < bundle.musicBuffer.duration) {
        musicSrc.start(startAt, bufOffset);
        musicSrc.stop(endAt + 0.05);
        this.activeSources.push(musicSrc);
      }
    }

    return startAt;
  }

  public stopAll(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.length = 0;
  }

  public async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    this.stopAll();
    if (this.destinationNode) {
      this.destinationNode.stream.getTracks().forEach((t) => t.stop());
    }
    try {
      await this.audioCtx.close();
    } catch {
      // Ignore already-closed context
    }
  }
}
