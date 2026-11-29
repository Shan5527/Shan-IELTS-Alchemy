import type { AiVoiceName, VoiceTonePreset } from '../types/content';
import type { SceneId } from '../types/scene';
import type { SceneNarrationScripts } from '../engine/timeline';

export interface AiVoiceOption {
  id: AiVoiceName;
  label: string;
  character: string;
}

export interface TonePresetOption {
  id: VoiceTonePreset;
  label: string;
  stylePrompt: string;
}

export const AI_VOICE_OPTIONS: AiVoiceOption[] = [
  {
    id: 'Kore',
    label: 'Kore — Clear & Warm',
    character: 'Polished studio narrator',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr — Bright & Crisp',
    character: 'Modern educational host',
  },
  {
    id: 'Charon',
    label: 'Charon — Deep & Composed',
    character: 'Authoritative academic baritone',
  },
  {
    id: 'Puck',
    label: 'Puck — Expressive & Lively',
    character: 'Engaging short-form creator',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir — Rich Studio Voice',
    character: 'Resonant storytelling tone',
  },
];

export const VOICE_TONE_PRESETS: TonePresetOption[] = [
  {
    id: 'ielts-instructor',
    label: 'Warm IELTS Instructor',
    stylePrompt:
      'Warm, articulate IELTS instructor with crisp English pronunciation, natural studio pacing, and subtle emphasis on key vocabulary',
  },
  {
    id: 'british-academic',
    label: 'Refined Academic Editorial',
    stylePrompt:
      'Refined, calm academic lecturer with clear British-leaning enunciation, measured pauses, and poised editorial authority',
  },
  {
    id: 'engaging-reels',
    label: 'Engaging Reels Coach',
    stylePrompt:
      'Confident, conversational language coach speaking directly to Instagram Reels learners with lively, encouraging warmth',
  },
  {
    id: 'calm-storyteller',
    label: 'Calm & Persuasive',
    stylePrompt:
      'Smooth, soothing, studio-quality narrator with effortless clarity and gentle conversational cadence',
  },
];

export function getToneStylePrompt(preset: VoiceTonePreset): string {
  return (
    VOICE_TONE_PRESETS.find((p) => p.id === preset)?.stylePrompt ??
    VOICE_TONE_PRESETS[0].stylePrompt
  );
}

export interface CachedAiNarration {
  cacheKey: string;
  wavBytesByScene: Record<SceneId, Uint8Array>;
  previewUrlByScene: Record<SceneId, string>;
}

const narrationCache = new Map<string, CachedAiNarration>();

export function buildNarrationCacheKey(
  scripts: SceneNarrationScripts,
  voiceName: AiVoiceName,
  tonePreset: VoiceTonePreset
): string {
  return JSON.stringify({ scripts, voiceName, tonePreset });
}

export function getCachedAiNarration(
  scripts: SceneNarrationScripts,
  voiceName: AiVoiceName,
  tonePreset: VoiceTonePreset
): CachedAiNarration | null {
  const key = buildNarrationCacheKey(scripts, voiceName, tonePreset);
  return narrationCache.get(key) ?? null;
}

export function clearAiNarrationCache(): void {
  for (const entry of narrationCache.values()) {
    Object.values(entry.previewUrlByScene).forEach((url) => URL.revokeObjectURL(url));
  }
  narrationCache.clear();
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates studio-quality neural WAV narration clips for all 5 scenes
 * via the server-side Gemini 3.8 TTS route (/api/tts/scenes) and caches them
 * in memory for instant preview playback and video export.
 */
export async function fetchAiSceneNarrations(
  scripts: SceneNarrationScripts,
  voiceName: AiVoiceName,
  tonePreset: VoiceTonePreset,
  signal?: AbortSignal
): Promise<CachedAiNarration> {
  const cacheKey = buildNarrationCacheKey(scripts, voiceName, tonePreset);
  const existing = narrationCache.get(cacheKey);
  if (existing) return existing;

  const sceneIds: SceneId[] = ['hook', 'term', 'meaning', 'example', 'takeaway'];
  const payload = {
    voiceName,
    toneStyle: getToneStylePrompt(tonePreset),
    scenes: sceneIds.map((id) => ({ id, text: scripts[id] })),
  };

  const response = await fetch('/api/tts/scenes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as {
    clips?: Record<string, string>;
    error?: string;
  };

  if (!response.ok || !data.clips) {
    throw new Error(
      data.error ||
        'Could not generate AI studio voice. You can also upload an MP3 from Luvvoice/EasyVoice or record via microphone.'
    );
  }

  const wavBytesByScene = {} as Record<SceneId, Uint8Array>;
  const previewUrlByScene = {} as Record<SceneId, string>;

  for (const id of sceneIds) {
    const b64 = data.clips[id];
    if (!b64) {
      throw new Error(`Missing AI voice clip for scene "${id}".`);
    }
    const bytes = base64ToUint8Array(b64);
    wavBytesByScene[id] = bytes;
    const blob = new Blob([bytes.buffer.slice(0) as ArrayBuffer], {
      type: 'audio/wav',
    });
    previewUrlByScene[id] = URL.createObjectURL(blob);
  }

  // Keep memory lean: keep only the latest 3 script generations cached
  if (narrationCache.size >= 3) {
    const oldestKey = narrationCache.keys().next().value;
    if (oldestKey) {
      const old = narrationCache.get(oldestKey);
      if (old) {
        Object.values(old.previewUrlByScene).forEach((u) => URL.revokeObjectURL(u));
      }
      narrationCache.delete(oldestKey);
    }
  }

  const result: CachedAiNarration = {
    cacheKey,
    wavBytesByScene,
    previewUrlByScene,
  };
  narrationCache.set(cacheKey, result);
  return result;
}

/**
 * Decodes cached WAV bytes for all 5 scenes into Web Audio AudioBuffers.
 */
export async function decodeSceneWavBuffers(
  audioCtx: BaseAudioContext,
  cached: CachedAiNarration
): Promise<Record<SceneId, AudioBuffer>> {
  const sceneIds: SceneId[] = ['hook', 'term', 'meaning', 'example', 'takeaway'];
  const entries = await Promise.all(
    sceneIds.map(async (id) => {
      const bytes = cached.wavBytesByScene[id];
      const ab = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer;
      const decoded = await audioCtx.decodeAudioData(ab);
      return [id, decoded] as const;
    })
  );
  return Object.fromEntries(entries) as Record<SceneId, AudioBuffer>;
}

/**
 * Formats the 5-scene narration script cleanly for 1-click copy into
 * external voice tools like Luvvoice, EasyVoice (Kokoro), or ElevenLabs.
 */
export function formatCopyableNarrationScript(
  scripts: SceneNarrationScripts
): string {
  return [
    scripts.hook,
    scripts.term,
    scripts.meaning,
    scripts.example,
    scripts.takeaway,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n\n');
}
