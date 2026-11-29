import { VIDEO_SPECS } from '../types/scene';
import { SERIES_REGISTRY } from '../weekdaySeries/seriesRegistry';
import type { StudioProject, StudioScene } from '../weekdaySeries/types';

export interface StudioTimelineScene extends StudioScene {
  index: number;
  numberLabel: string;
  startSec: number;
  endSec: number;
}

export interface StudioTimelinePlan {
  scenes: StudioTimelineScene[];
  totalDurationSec: number;
  fps: number;
  width: number;
  height: number;
}

export interface StudioActiveFrame {
  scene: StudioTimelineScene;
  previousScene: StudioTimelineScene | null;
  localTimeSec: number;
  localProgress: number;
  globalProgress: number;
  transitionProgress: number; // 0..1 during transition-in window
}

export interface SubtitleCue {
  sceneId: string;
  sceneNumber: string;
  startSec: number;
  endSec: number;
  text: string;
}

export function buildStudioTimeline(
  scenes: StudioScene[],
  options?: {
    sceneAudioDurationsSec?: Record<string, number>;
    customFullNarrationDurationSec?: number;
  }
): StudioTimelinePlan {
  const safeScenes: StudioScene[] =
    scenes.length > 0
      ? scenes
      : [
          {
            id: 'fallback-1',
            role: 'hook',
            title: 'Opening',
            shortLabel: 'Opening',
            durationSec: 4,
            kicker: 'IELTS ALCHEMY',
            headline: 'Add a scene to start building your reel.',
            subtext: '',
            highlightPhrase: '',
            narrationText: 'Add a scene to start building your reel.',
            subtitleText: 'Add a scene to start building your reel.',
            visualAsset: 'editorial-paper',
            characterCue: 'none',
            animation: 'editorial-fade',
            transition: 'crossfade',
            sfx: 'none',
          },
        ];

  const durations = safeScenes.map((scene) => {
    const measured = options?.sceneAudioDurationsSec?.[scene.id];
    if (typeof measured === 'number' && measured > 0) {
      return Math.max(2.5, Math.min(18, Number((measured + 0.8).toFixed(2))));
    }
    return Math.max(2.0, Math.min(20, Number((scene.durationSec || 4.5).toFixed(2))));
  });

  const rawTotal = durations.reduce((sum, d) => sum + d, 0);
  const customFull = options?.customFullNarrationDurationSec;
  if (typeof customFull === 'number' && customFull > rawTotal && customFull <= 65) {
    const scale = (customFull + 0.6) / rawTotal;
    for (let i = 0; i < durations.length; i++) {
      durations[i] = Number((durations[i] * scale).toFixed(2));
    }
  }

  let cursor = 0;
  const timedScenes: StudioTimelineScene[] = safeScenes.map((scene, index) => {
    const durationSec = durations[index];
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number((cursor + durationSec).toFixed(3));
    cursor = endSec;
    return {
      ...scene,
      index,
      numberLabel: String(index + 1).padStart(2, '0'),
      durationSec,
      startSec,
      endSec,
    };
  });

  return {
    scenes: timedScenes,
    totalDurationSec: Number(cursor.toFixed(3)),
    fps: VIDEO_SPECS.FPS,
    width: VIDEO_SPECS.WIDTH,
    height: VIDEO_SPECS.HEIGHT,
  };
}

export function getStudioFrameAtTime(
  timeline: StudioTimelinePlan,
  timeSec: number
): StudioActiveFrame {
  const total = Math.max(0.001, timeline.totalDurationSec);
  const clamped = Math.max(0, Math.min(total, timeSec));

  let activeIndex = timeline.scenes.length - 1;
  for (let i = 0; i < timeline.scenes.length; i++) {
    if (clamped < timeline.scenes[i].endSec) {
      activeIndex = i;
      break;
    }
  }

  const scene = timeline.scenes[activeIndex];
  const previousScene = activeIndex > 0 ? timeline.scenes[activeIndex - 1] : null;
  const localTimeSec = Math.max(0, Math.min(scene.durationSec, clamped - scene.startSec));
  const localProgress =
    scene.durationSec > 0 ? Math.min(1, localTimeSec / scene.durationSec) : 1;
  const globalProgress = Math.min(1, clamped / total);
  const transitionWindow = scene.transition === 'cut' ? 0.01 : 0.42;
  const transitionProgress =
    activeIndex === 0 ? 1 : Math.max(0, Math.min(1, localTimeSec / transitionWindow));

  return {
    scene,
    previousScene,
    localTimeSec,
    localProgress,
    globalProgress,
    transitionProgress,
  };
}

export function buildSubtitleTimeline(timeline: StudioTimelinePlan): SubtitleCue[] {
  return timeline.scenes.map((scene) => ({
    sceneId: scene.id,
    sceneNumber: scene.numberLabel,
    startSec: scene.startSec,
    endSec: scene.endSec,
    text: (scene.subtitleText || scene.narrationText || scene.headline).trim(),
  }));
}

export function formatStudioCopyableScript(scenes: StudioScene[]): string {
  return scenes
    .map((scene, idx) => {
      const label = `SCENE ${String(idx + 1).padStart(2, '0')} (${scene.title})`;
      const line = (scene.narrationText || scene.headline).trim();
      return `${label}\n${line}`;
    })
    .join('\n\n');
}

export function buildStudioExportFilename(
  project: StudioProject,
  extension: 'mp4' | 'webm'
): string {
  const series = SERIES_REGISTRY[project.seriesId];
  const cleanTitle = (project.meta.title || series.seriesName)
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 44);
  return `IELTS_Alchemy_${series.weekday}_${cleanTitle || 'Reel'}.${extension}`;
}

export function validateStudioProject(project: StudioProject): string | null {
  if (!project.meta.title.trim()) {
    return 'Please give your video project a title before exporting.';
  }
  if (!project.scenes || project.scenes.length === 0) {
    return 'Add at least one scene before generating a video.';
  }
  const hasAnyText = project.scenes.some(
    (s) => s.headline.trim().length > 0 || s.narrationText.trim().length > 0
  );
  if (!hasAnyText) {
    return 'At least one scene must contain on-screen text or narration.';
  }
  return null;
}

export function createBlankCustomScene(index: number): StudioScene {
  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'custom',
    title: `Custom Scene ${index + 1}`,
    shortLabel: `Scene ${index + 1}`,
    durationSec: 4.5,
    kicker: `SCENE ${String(index + 1).padStart(2, '0')}`,
    headline: 'Enter your scene headline here',
    subtext: 'Add supporting explanation or context.',
    highlightPhrase: '',
    narrationText: 'Enter your voiceover line for this scene.',
    subtitleText: 'Enter your subtitle caption for this scene.',
    visualAsset: 'editorial-paper',
    characterCue: 'none',
    animation: 'editorial-fade',
    transition: 'crossfade',
    sfx: 'none',
  };
}
