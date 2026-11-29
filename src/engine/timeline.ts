import type { LexiContentState } from '../types/content';
import {
  VIDEO_SPECS,
  type ActiveSceneFrame,
  type SceneDescriptor,
  type SceneId,
  type TimelinePlan,
} from '../types/scene';

export interface SceneNarrationScripts {
  hook: string;
  term: string;
  meaning: string;
  example: string;
  takeaway: string;
}

const BASE_DURATIONS: Record<SceneId, { min: number; base: number; max: number }> = {
  hook: { min: 3.4, base: 4.0, max: 5.5 },
  term: { min: 4.2, base: 4.8, max: 6.5 },
  meaning: { min: 5.0, base: 5.8, max: 8.0 },
  example: { min: 5.8, base: 6.6, max: 9.0 },
  takeaway: { min: 4.6, base: 5.4, max: 7.5 },
};

/**
 * Generates clean, natural English narration scripts for all 5 scenes
 * strictly from the user's entered content (never inventing extra meanings).
 */
export function buildNarrationScripts(content: LexiContentState): SceneNarrationScripts {
  if (content.type === 'vocabulary') {
    const v = content.vocabulary;
    const hook = v.hookText.trim() || 'Want to sound more articulate in IELTS?';
    const word = v.word.trim();
    const pos = v.partOfSpeech ? `, ${v.partOfSpeech.toLowerCase()}.` : '.';
    const term = `${word}${pos}`;
    const meaning = `Meaning. ${v.meaning.trim()}`;
    const example = `In context. ${v.example.trim()}`;

    const takeawayParts: string[] = [];
    if (v.synonyms.trim()) {
      takeawayParts.push(`Synonyms include ${v.synonyms.trim()}.`);
    }
    if (v.ieltsTip.trim()) {
      takeawayParts.push(v.ieltsTip.trim());
    }
    takeawayParts.push('Expand your English.');
    const takeaway = takeawayParts.join(' ');

    return { hook, term, meaning, example, takeaway };
  } else {
    const idm = content.idiom;
    const hook =
      idm.hookText.trim() || 'Looking for a natural way to start a conversation?';
    const term = `${idm.idiom.trim()}.`;
    const meaning = `Meaning. ${idm.meaning.trim()}`;
    const example = `In context. ${idm.example.trim()}`;

    const takeawayParts: string[] = [];
    if (idm.context.trim()) {
      takeawayParts.push(`Best used for ${idm.context.trim()}.`);
    }
    if (idm.ieltsTip.trim()) {
      takeawayParts.push(idm.ieltsTip.trim());
    }
    takeawayParts.push('Expand your English.');
    const takeaway = takeawayParts.join(' ');

    return { hook, term, meaning, example, takeaway };
  }
}

function estimateReadingSeconds(text: string, speedMultiplier = 1.0): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  // ~2.4 spoken words per second at 1.0x speed + editorial breathing pause
  const spoken = words / (2.4 * Math.max(0.7, speedMultiplier));
  return spoken + 1.1;
}

/**
 * Calculates the master 5-scene timeline.
 * When actual per-scene narration AudioBuffer durations are provided, each scene
 * expands gracefully to fit its audio plus an editorial breathing pad so voice
 * narration never clips or drifts out of sync.
 */
export function buildTimeline(
  content: LexiContentState,
  options?: {
    narrationSpeed?: number;
    sceneAudioDurationsSec?: Partial<Record<SceneId, number>>;
    customFullNarrationDurationSec?: number;
  }
): TimelinePlan {
  const scripts = buildNarrationScripts(content);
  const speed = options?.narrationSpeed ?? 1.0;
  const audioDurs = options?.sceneAudioDurationsSec;

  const sceneMeta: Array<{
    id: SceneId;
    title: string;
    shortLabel: string;
    script: string;
  }> = [
    { id: 'hook', title: 'Hook', shortLabel: 'Hook', script: scripts.hook },
    {
      id: 'term',
      title: content.type === 'vocabulary' ? 'Target Word' : 'Idiom',
      shortLabel: content.type === 'vocabulary' ? 'Word' : 'Idiom',
      script: scripts.term,
    },
    { id: 'meaning', title: 'Meaning', shortLabel: 'Meaning', script: scripts.meaning },
    { id: 'example', title: 'In Context', shortLabel: 'Example', script: scripts.example },
    { id: 'takeaway', title: 'IELTS Takeaway', shortLabel: 'Takeaway', script: scripts.takeaway },
  ];

  const durations = sceneMeta.map((meta) => {
    const limits = BASE_DURATIONS[meta.id];
    const measuredAudio = audioDurs?.[meta.id];
    if (typeof measuredAudio === 'number' && measuredAudio > 0) {
      // Pad with 0.35s lead-in + 0.55s settle so transitions breathe smoothly
      const needed = measuredAudio + 0.9;
      return Math.max(limits.min, Math.min(limits.max + 2.5, Number(needed.toFixed(2))));
    }
    const estimated = estimateReadingSeconds(meta.script, speed);
    const clamped = Math.max(limits.min, Math.min(limits.max, Math.max(limits.base, estimated)));
    return Number(clamped.toFixed(2));
  });

  // If the user uploaded/recorded a single continuous narration track that is longer
  // than the base sum, distribute the extra duration proportionally across scenes
  // while keeping total reasonable.
  const rawTotal = durations.reduce((a, b) => a + b, 0);
  const customFull = options?.customFullNarrationDurationSec;
  if (typeof customFull === 'number' && customFull > rawTotal && customFull <= 45) {
    const scale = (customFull + 0.6) / rawTotal;
    for (let i = 0; i < durations.length; i++) {
      durations[i] = Number((durations[i] * scale).toFixed(2));
    }
  }

  let cursor = 0;
  const scenes: SceneDescriptor[] = sceneMeta.map((meta, index) => {
    const durationSec = durations[index];
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number((cursor + durationSec).toFixed(3));
    cursor = endSec;
    return {
      index,
      numberLabel: String(index + 1).padStart(2, '0'),
      id: meta.id,
      title: meta.title,
      shortLabel: meta.shortLabel,
      startSec,
      endSec,
      durationSec,
      narrationText: meta.script,
    };
  });

  return {
    scenes,
    totalDurationSec: Number(cursor.toFixed(3)),
    fps: VIDEO_SPECS.FPS,
    width: VIDEO_SPECS.WIDTH,
    height: VIDEO_SPECS.HEIGHT,
  };
}

/**
 * Resolves the active scene and normalized local/global progress for any timestamp.
 */
export function getFrameAtTime(
  timeline: TimelinePlan,
  timeSec: number
): ActiveSceneFrame {
  const total = Math.max(0.001, timeline.totalDurationSec);
  const clamped = Math.max(0, Math.min(total, timeSec));

  let active = timeline.scenes[timeline.scenes.length - 1];
  for (const scene of timeline.scenes) {
    if (clamped < scene.endSec) {
      active = scene;
      break;
    }
  }

  const localTimeSec = Math.max(0, Math.min(active.durationSec, clamped - active.startSec));
  const localProgress =
    active.durationSec > 0 ? Math.min(1, localTimeSec / active.durationSec) : 1;
  const globalProgress = Math.min(1, clamped / total);

  return {
    scene: active,
    localTimeSec,
    localProgress,
    globalProgress,
  };
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Returns eased 0..1 progress for a sub-interval [startSec, startSec + durationSec].
 */
export function segmentProgress(
  localTimeSec: number,
  startSec: number,
  durationSec: number,
  easing: (t: number) => number = easeOutCubic
): number {
  if (durationSec <= 0) return localTimeSec >= startSec ? 1 : 0;
  return easing(clamp01((localTimeSec - startSec) / durationSec));
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, seconds);
  const totalTenths = Math.round(s * 10);
  const wholeSecs = Math.floor(totalTenths / 10);
  const tenths = totalTenths % 10;
  const mins = Math.floor(wholeSecs / 60);
  const secs = wholeSecs % 60;
  if (mins > 0) {
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }
  return `${secs}.${tenths}s`;
}
