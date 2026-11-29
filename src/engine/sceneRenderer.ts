import type { LexiContentState } from '../types/content';
import { VIDEO_SPECS, type TimelinePlan } from '../types/scene';
import { getFrameAtTime } from './timeline';
import { renderEditorialTemplateFrame } from '../templates/EditorialTemplate';
import collegeLogoUrl from '../../images/logo_main.svg';

let cachedPaperTile: HTMLCanvasElement | null = null;
let cachedCollegeLogo: HTMLImageElement | null = null;
let logoLoadPromise: Promise<HTMLImageElement | null> | null = null;

function createPaperGrainTile(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedPaperTile) return cachedPaperTile;

  const tile = document.createElement('canvas');
  tile.width = 180;
  tile.height = 180;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  const imgData = tctx.createImageData(180, 180);
  const data = imgData.data;
  // Deterministic PRNG for consistent paper grain across renders
  let seed = 133742;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  tctx.putImageData(imgData, 0, 0);
  cachedPaperTile = tile;
  return tile;
}

/**
 * Preloads the college SVG logo into a decoded HTMLImageElement so Canvas 2D
 * draws it synchronously from Frame 0 in both live preview and WebM exports.
 */
export function loadCollegeLogoImage(): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  if (cachedCollegeLogo && cachedCollegeLogo.complete && cachedCollegeLogo.naturalWidth > 0) {
    return Promise.resolve(cachedCollegeLogo);
  }
  if (logoLoadPromise) return logoLoadPromise;

  logoLoadPromise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      cachedCollegeLogo = img;
      resolve(img);
    };
    img.onerror = () => {
      resolve(null);
    };
    img.src = collegeLogoUrl;
  });

  return logoLoadPromise;
}

/**
 * Ensures locally bundled editorial web fonts and the institutional SVG logo
 * are fully loaded before Canvas rendering or video export begins.
 */
export async function ensureEditorialFontsLoaded(): Promise<void> {
  const logoPromise = loadCollegeLogoImage();

  if (typeof document === 'undefined' || !('fonts' in document)) {
    await logoPromise;
    return;
  }
  try {
    await Promise.all([
      document.fonts.load('600 64px "Bricolage Grotesque"'),
      document.fonts.load('700 96px "Bricolage Grotesque"'),
      document.fonts.load('600 42px "Fraunces"'),
      document.fonts.load('700 54px "Fraunces"'),
      document.fonts.load('400 48px "Instrument Sans"'),
      document.fonts.load('500 48px "Instrument Sans"'),
      document.fonts.load('600 48px "Instrument Sans"'),
      document.fonts.load('400 24px "IBM Plex Mono"'),
      document.fonts.load('500 24px "IBM Plex Mono"'),
      logoPromise,
    ]);
    await document.fonts.ready;
  } catch {
    await logoPromise;
  }
}

export class SceneRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly paperPattern: CanvasPattern | null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    if (this.canvas.width !== VIDEO_SPECS.WIDTH) {
      this.canvas.width = VIDEO_SPECS.WIDTH;
    }
    if (this.canvas.height !== VIDEO_SPECS.HEIGHT) {
      this.canvas.height = VIDEO_SPECS.HEIGHT;
    }
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D Canvas rendering context.');
    }
    this.ctx = ctx;
    const tile = createPaperGrainTile();
    this.paperPattern = tile ? this.ctx.createPattern(tile, 'repeat') : null;

    // Trigger logo preload immediately if not yet cached
    if (!cachedCollegeLogo) {
      void loadCollegeLogoImage();
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public renderAtTime(
    timeline: TimelinePlan,
    content: LexiContentState,
    timeSec: number,
    showSafeAreaGuide = false
  ): void {
    const frame = getFrameAtTime(timeline, timeSec);
    renderEditorialTemplateFrame(this.ctx, frame, content, {
      showSafeAreaGuide,
      paperPattern: this.paperPattern,
      collegeLogo: cachedCollegeLogo,
    });
  }
}
