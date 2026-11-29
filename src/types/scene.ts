export type SceneId = 'hook' | 'term' | 'meaning' | 'example' | 'takeaway';

export interface SceneDescriptor {
  index: number; // 0..4
  numberLabel: string; // "01".."05"
  id: SceneId;
  title: string;
  shortLabel: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  narrationText: string;
}

export interface TimelinePlan {
  scenes: SceneDescriptor[];
  totalDurationSec: number;
  fps: number;
  width: number;
  height: number;
}

export interface ActiveSceneFrame {
  scene: SceneDescriptor;
  localTimeSec: number;
  localProgress: number; // 0..1
  globalProgress: number; // 0..1
}

export type ExportStage =
  | 'idle'
  | 'validating'
  | 'preparing-narration'
  | 'preparing-music'
  | 'calculating-timeline'
  | 'initializing-renderer'
  | 'recording'
  | 'finalizing'
  | 'complete'
  | 'cancelled'
  | 'error';

export interface ExportProgress {
  stage: ExportStage;
  stageLabel: string;
  percent: number; // 0..100
  elapsedSec: number;
  estimatedRemainingSec: number | null;
  currentSceneNumber: number;
  errorMessage?: string;
}

export interface GeneratedVideoResult {
  blob: Blob;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
}

export const VIDEO_SPECS = {
  WIDTH: 1080,
  HEIGHT: 1920,
  FPS: 30,
  ASPECT_RATIO: 9 / 16,
  // Instagram Reels safe margins (in 1080x1920 canvas coordinates)
  SAFE_TOP: 220,
  SAFE_BOTTOM: 340,
  SAFE_LEFT: 96,
  SAFE_RIGHT: 130,
} as const;
