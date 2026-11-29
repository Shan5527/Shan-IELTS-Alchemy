import type {
  AiVoiceName,
  AudioSettings,
  CustomAudioAssets,
  VoiceTonePreset,
} from '../types/content';
import { getToneStylePrompt } from '../audio/ttsEngine';
import { decodeBlobToAudioBuffer } from '../audio/voiceRecorder';
import type { StudioScene } from '../weekdaySeries/types';
import type { StudioTimelinePlan } from '../sceneEditor/sceneTimeline';

export interface StudioCachedNarration {
  cacheKey: string;
  wavBytesBySceneId: Record<string, Uint8Array>;
  previewUrlBySceneId: Record<string, string>;
}

const studioNarrationCache = new Map<string, StudioCachedNarration>();

function buildCacheKey(
  scenes: StudioScene[],
  voiceName: AiVoiceName,
  tonePreset: VoiceTonePreset
): string {
  const minimal = scenes.map((s) => ({
    id: s.id,
    text: (s.narrationText || s.headline).trim(),
  }));
  return JSON.stringify({ minimal, voiceName, tonePreset });
}

export function getCachedStudioNarration(
  scenes: StudioScene[],
  voiceName: AiVoiceName,
  tonePreset: VoiceTonePreset
): StudioCachedNarration | null {
  return studioNarrationCache.get(buildCacheKey(scenes, voiceName, tonePreset)) ?? null;
}

export function clearStudioNarrationCache(): void {
  for (const entry of studioNarrationCache.values()) {
    Object.values(entry.previewUrlBySceneId).forEach((u) => URL.revokeObjectURL(u));
  }
  studioNarrationCache.clear();
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function fetchStudioAiNarrations(
  scenes: StudioScene[],
  voiceName: AiVoiceName,
  tonePreset: VoiceTonePreset,
  signal?: AbortSignal
): Promise<StudioCachedNarration> {
  const cacheKey = buildCacheKey(scenes, voiceName, tonePreset);
  const existing = studioNarrationCache.get(cacheKey);
  if (existing) return existing;

  const targetScenes = scenes.slice(0, 10).map((s) => ({
    id: s.id,
    text: (s.narrationText || s.headline).trim().slice(0, 580),
  }));

  const response = await fetch('/api/tts/scenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voiceName,
      toneStyle: getToneStylePrompt(tonePreset),
      scenes: targetScenes,
    }),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as {
    clips?: Record<string, string>;
    error?: string;
  };

  if (!response.ok || !data.clips) {
    throw new Error(
      data.error ||
        'Could not generate AI studio voice. You can upload an MP3/WAV or record directly via microphone.'
    );
  }

  const wavBytesBySceneId: Record<string, Uint8Array> = {};
  const previewUrlBySceneId: Record<string, string> = {};

  for (const item of targetScenes) {
    const b64 = data.clips[item.id];
    if (!b64) {
      throw new Error(`Missing AI voice clip for scene "${item.id}".`);
    }
    const bytes = base64ToUint8Array(b64);
    wavBytesBySceneId[item.id] = bytes;
    const blob = new Blob([bytes.buffer.slice(0) as ArrayBuffer], {
      type: 'audio/wav',
    });
    previewUrlBySceneId[item.id] = URL.createObjectURL(blob);
  }

  if (studioNarrationCache.size >= 3) {
    const oldest = studioNarrationCache.keys().next().value;
    if (oldest) {
      const old = studioNarrationCache.get(oldest);
      if (old) {
        Object.values(old.previewUrlBySceneId).forEach((u) => URL.revokeObjectURL(u));
      }
      studioNarrationCache.delete(oldest);
    }
  }

  const result: StudioCachedNarration = {
    cacheKey,
    wavBytesBySceneId,
    previewUrlBySceneId,
  };
  studioNarrationCache.set(cacheKey, result);
  return result;
}

export interface StudioPreparedAudioBundle {
  narrationBySceneId: Record<string, AudioBuffer>;
  fullNarrationBuffer: AudioBuffer | null;
  musicBuffer: AudioBuffer | null;
  sceneNarrationDurationsSec: Record<string, number>;
  customFullNarrationDurationSec?: number;
}

export async function prepareStudioAudioBundle(
  audioCtx: BaseAudioContext,
  scenes: StudioScene[],
  audioSettings: AudioSettings,
  customAudio: CustomAudioAssets,
  onStage?: (stage: 'narration' | 'music') => void,
  signal?: AbortSignal
): Promise<StudioPreparedAudioBundle> {
  const narrationBySceneId: Record<string, AudioBuffer> = {};
  const sceneNarrationDurationsSec: Record<string, number> = {};
  let fullNarrationBuffer: AudioBuffer | null = null;
  let customFullNarrationDurationSec: number | undefined;

  const speed = Math.max(0.85, Math.min(1.2, audioSettings.narrationSpeed || 1.0));

  if (audioSettings.narrationEnabled) {
    onStage?.('narration');
    if (audioSettings.narrationSource === 'ai-voice') {
      const cached = await fetchStudioAiNarrations(
        scenes,
        audioSettings.aiVoiceName,
        audioSettings.voiceTonePreset,
        signal
      );
      await Promise.all(
        Object.entries(cached.wavBytesBySceneId).map(async ([sceneId, bytes]) => {
          const ab = bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ) as ArrayBuffer;
          const decoded = await audioCtx.decodeAudioData(ab);
          narrationBySceneId[sceneId] = decoded;
          sceneNarrationDurationsSec[sceneId] = decoded.duration / speed;
        })
      );
    } else if (audioSettings.narrationSource === 'record') {
      if (!customAudio.recordedNarrationBlob) {
        throw new Error(
          'Narration is set to "Record Mic", but no recording exists yet. Record your narration or switch to AI Studio Voice.'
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
          'Narration is set to "Upload MP3", but no audio file has been uploaded yet.'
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
        'Background music is enabled, but no music file has been uploaded yet. Upload a royalty-free MP3/WAV or disable Background Music.'
      );
    }
    musicBuffer = await decodeBlobToAudioBuffer(
      audioCtx,
      customAudio.uploadedMusicFile
    );
  }

  return {
    narrationBySceneId,
    fullNarrationBuffer,
    musicBuffer,
    sceneNarrationDurationsSec,
    customFullNarrationDurationSec,
  };
}

export class StudioAudioMixer {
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

  public async startPlayback(
    bundle: StudioPreparedAudioBundle,
    timeline: StudioTimelinePlan,
    settings: AudioSettings,
    options: { startOffsetSec?: number; monitorThroughSpeakers?: boolean } = {}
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

    // Keep MediaRecorder audio track alive continuously
    if (this.destinationNode) {
      const keepAlive = this.audioCtx.createOscillator();
      const keepGain = this.audioCtx.createGain();
      keepGain.gain.setValueAtTime(0.00001, startAt);
      keepAlive.connect(keepGain);
      keepGain.connect(masterGain);
      keepAlive.start(startAt);
      keepAlive.stop(startAt + remainingSec + 0.15);
    }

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
          const buf = bundle.narrationBySceneId[scene.id];
          if (!buf) continue;
          const effectiveDur = buf.duration / speed;
          const clipStart = scene.startSec + 0.2;
          const clipEnd = clipStart + effectiveDur;
          if (clipEnd <= offsetSec) continue;

          const src = this.audioCtx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.setValueAtTime(speed, startAt);
          src.connect(voiceGain);

          if (clipStart >= offsetSec) {
            const when = startAt + (clipStart - offsetSec);
            const maxTimelineDur = Math.max(0.01, timeline.totalDurationSec - clipStart);
            src.start(when, 0, Math.min(buf.duration, maxTimelineDur * speed));
          } else {
            const innerOff = (offsetSec - clipStart) * speed;
            src.start(startAt, innerOff, Math.max(0.01, buf.duration - innerOff));
          }
          this.activeSources.push(src);
        }
      }
    }

    if (settings.musicEnabled && bundle.musicBuffer && settings.musicVolume > 0) {
      const musicGain = this.audioCtx.createGain();
      const targetVol = settings.musicVolume;
      const fadeIn = Math.min(settings.musicFadeInSec, timeline.totalDurationSec * 0.4);
      const fadeOut = Math.min(settings.musicFadeOutSec, timeline.totalDurationSec * 0.45);
      const endAt = startAt + remainingSec;
      const startVol =
        offsetSec < fadeIn && fadeIn > 0.05
          ? targetVol * (offsetSec / fadeIn)
          : targetVol;

      musicGain.gain.setValueAtTime(Math.max(0.0001, startVol), startAt);
      if (offsetSec < fadeIn && fadeIn > 0.05) {
        musicGain.gain.linearRampToValueAtTime(targetVol, startAt + (fadeIn - offsetSec));
      }
      const fadeOutStart = Math.max(0, timeline.totalDurationSec - fadeOut);
      if (fadeOut > 0.05 && fadeOutStart > offsetSec) {
        musicGain.gain.setValueAtTime(targetVol, startAt + (fadeOutStart - offsetSec));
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
      // Ignore closed context
    }
  }
}
