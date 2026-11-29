import { VIDEO_SPECS } from '../types/scene';
import {
  fitFontSize,
  wrapHighlightedLines,
  wrapTextLines,
} from '../engine/textLayout';
import {
  clamp01,
  easeOutCubic,
  easeOutQuart,
  segmentProgress,
} from '../engine/timeline';
import { EDITORIAL_FONTS, EDITORIAL_PALETTE } from '../templates/EditorialTemplate';
import { SERIES_REGISTRY } from '../weekdaySeries/seriesRegistry';
import type {
  CharacterMode,
  SeriesPalette,
  StudioProject,
  SubtitleStyle,
  VisualStyle,
} from '../weekdaySeries/types';
import type {
  StudioActiveFrame,
  StudioTimelinePlan,
  StudioTimelineScene,
} from '../sceneEditor/sceneTimeline';
import { getStudioFrameAtTime } from '../sceneEditor/sceneTimeline';
import { loadCollegeLogoImage } from '../engine/sceneRenderer';

const CONTENT_X = VIDEO_SPECS.SAFE_LEFT; // 96
const CONTENT_RIGHT = VIDEO_SPECS.WIDTH - VIDEO_SPECS.SAFE_RIGHT; // 950
const CONTENT_W = CONTENT_RIGHT - CONTENT_X; // 854

let cachedGrainTile: HTMLCanvasElement | null = null;
let cachedLogoImg: HTMLImageElement | null = null;

function getPaperGrainTile(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainTile) return cachedGrainTile;
  const tile = document.createElement('canvas');
  tile.width = 180;
  tile.height = 180;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  const imgData = tctx.createImageData(180, 180);
  const data = imgData.data;
  let seed = 424242;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  tctx.putImageData(imgData, 0, 0);
  cachedGrainTile = tile;
  return tile;
}

function resolvePalette(project: StudioProject): SeriesPalette {
  const base = SERIES_REGISTRY[project.seriesId].palette;
  const style: VisualStyle = project.creative.visualStyle;
  switch (style) {
    case 'studio-charcoal':
      return {
        ...base,
        surface: '#F4F2EC',
        accent: '#2C4B5E',
        highlight: '#D9AC62',
        darkPlate: '#1B2429',
      };
    case 'botanical-green':
      return {
        ...base,
        surface: '#F3F5EE',
        accent: '#2E5A44',
        highlight: '#C8923E',
        darkPlate: '#1D2B24',
      };
    case 'warm-ochre':
      return {
        ...base,
        surface: '#F6F1E4',
        accent: '#A96B1A',
        highlight: '#2E5A44',
        darkPlate: '#25211A',
      };
    case 'high-contrast':
      return {
        ...base,
        surface: '#F7F3EC',
        accent: '#9E2A2B',
        highlight: '#2E5A44',
        darkPlate: '#201D1C',
      };
    case 'editorial-ivory':
    default:
      return base;
  }
}

function setFont(
  ctx: CanvasRenderingContext2D,
  family: string,
  size: number,
  weight: number | string = 400
): void {
  ctx.font = `${weight} ${size}px ${family}`;
}

function drawCharacterEmblem(
  ctx: CanvasRenderingContext2D,
  mode: CharacterMode,
  x: number,
  y: number,
  palette: SeriesPalette,
  isDark: boolean,
  alpha: number
): void {
  if (mode === 'none' || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const stroke = isDark ? '#F5F2EA' : palette.ink;
  const accent = isDark ? palette.highlight : palette.accent;
  const cardBg = isDark ? 'rgba(245, 242, 234, 0.08)' : 'rgba(255, 255, 255, 0.72)';

  ctx.fillStyle = cardBg;
  ctx.strokeStyle = isDark ? 'rgba(245,242,234,0.2)' : 'rgba(32,41,35,0.16)';
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, 270, 86);
  ctx.strokeRect(x, y, 270, 86);

  // Geometric editorial avatar icon
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + 42, y + 43, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F5F2EA';
  setFont(ctx, EDITORIAL_FONTS.display, 24, 700);
  ctx.textAlign = 'center';
  const monoInitial =
    mode === 'kabir-host' ? 'K' : mode === 'dual-dialogue' ? 'A·B' : 'IA';
  ctx.fillText(monoInitial, x + 42, y + 51);

  ctx.textAlign = 'left';
  ctx.fillStyle = stroke;
  setFont(ctx, EDITORIAL_FONTS.body, 22, 600);
  const label =
    mode === 'kabir-host'
      ? 'Kabir · Campus Host'
      : mode === 'dual-dialogue'
        ? 'Real Dialogue'
        : 'IELTS Speaking Coach';
  ctx.fillText(label, x + 80, y + 40);

  ctx.fillStyle = isDark ? 'rgba(245,242,234,0.68)' : '#697569';
  setFont(ctx, EDITORIAL_FONTS.mono, 15, 500);
  const sub =
    mode === 'kabir-host'
      ? 'TENSE SITUATIONS'
      : mode === 'dual-dialogue'
        ? 'CONVERSATIONAL'
        : 'FLUENCY GUIDE';
  ctx.fillText(sub, x + 80, y + 64);
  ctx.restore();
}

function drawVisualBackdrop(
  ctx: CanvasRenderingContext2D,
  scene: StudioTimelineScene,
  palette: SeriesPalette,
  localProgress: number
): void {
  const isDark = Boolean(scene.darkPlate || scene.visualAsset === 'dark-spotlight');
  const { WIDTH, HEIGHT } = VIDEO_SPECS;

  ctx.fillStyle = isDark ? palette.darkPlate : palette.surface;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (scene.visualAsset === 'contrast-split' && !isDark) {
    ctx.save();
    ctx.fillStyle = palette.surfaceAlt;
    ctx.fillRect(0, 0, WIDTH, 690);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(CONTENT_X, 688, CONTENT_W * easeOutCubic(Math.min(1, localProgress * 2.2)), 4);
    ctx.restore();
  } else if (scene.visualAsset === 'phonetic-wave' && !isDark) {
    // Rhythmic editorial sound bars along upper band
    ctx.save();
    const bars = 26;
    const barGap = CONTENT_W / bars;
    for (let i = 0; i < bars; i++) {
      const wave =
        0.3 +
        0.7 * Math.abs(Math.sin(i * 0.62 + localProgress * Math.PI * 3.2));
      const h = 14 + wave * 42;
      ctx.fillStyle = i % 3 === 0 ? palette.accent : 'rgba(32, 41, 35, 0.14)';
      ctx.fillRect(CONTENT_X + i * barGap, 470 - h / 2, 10, h);
    }
    ctx.restore();
  } else if (scene.visualAsset === 'grammar-diagnosis' && !isDark) {
    // Editorial ruled diagnostic margin lines
    ctx.save();
    ctx.strokeStyle = 'rgba(158, 42, 43, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CONTENT_X - 24, 410);
    ctx.lineTo(CONTENT_X - 24, 1340);
    ctx.stroke();
    ctx.restore();
  } else if (scene.visualAsset === 'fluency-stage' && !isDark) {
    // Architectural accent column
    ctx.save();
    ctx.fillStyle = palette.accentSoft;
    ctx.fillRect(CONTENT_RIGHT - 180, 390, 180, 980);
    ctx.restore();
  } else if (scene.visualAsset === 'dialogue-cards' && !isDark) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = 'rgba(32, 41, 35, 0.12)';
    ctx.lineWidth = 2;
    ctx.fillRect(CONTENT_X, 540, CONTENT_W, 290);
    ctx.strokeRect(CONTENT_X, 540, CONTENT_W, 290);
    ctx.fillStyle = palette.accentSoft;
    ctx.fillRect(CONTENT_X, 870, CONTENT_W, 310);
    ctx.strokeRect(CONTENT_X, 870, CONTENT_W, 310);
    ctx.restore();
  }
}

function drawSynchronizedSubtitles(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: SubtitleStyle,
  localProgress: number,
  palette: SeriesPalette,
  isDark: boolean
): void {
  const clean = text.trim();
  if (!clean || style === 'off') return;

  ctx.save();
  setFont(ctx, EDITORIAL_FONTS.body, 32, 600);
  const lines = wrapTextLines(
    clean,
    CONTENT_W - 64,
    (sample) => ctx.measureText(sample).width
  ).slice(0, 2);
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const lineHeight = 42;
  const boxH = lines.length * lineHeight + 34;
  const boxY = 1405 - boxH / 2;

  if (style === 'editorial-bar') {
    ctx.fillStyle = isDark ? 'rgba(245, 242, 234, 0.94)' : 'rgba(32, 41, 35, 0.92)';
    ctx.fillRect(CONTENT_X, boxY, CONTENT_W, boxH);
    ctx.fillStyle = isDark ? palette.darkPlate : '#F5F2EA';
    ctx.textAlign = 'center';
    lines.forEach((line, idx) => {
      ctx.fillText(line, CONTENT_X + CONTENT_W / 2, boxY + 46 + idx * lineHeight);
    });
  } else if (style === 'minimal-caption') {
    ctx.fillStyle = isDark ? '#F5F2EA' : palette.ink;
    ctx.textAlign = 'center';
    lines.forEach((line, idx) => {
      ctx.fillText(line, CONTENT_X + CONTENT_W / 2, boxY + 44 + idx * lineHeight);
    });
  } else if (style === 'highlighted-word') {
    // Progressive word highlight synced with scene playback progress
    const words = clean.split(/\s+/);
    const activeWordIdx = Math.min(
      words.length - 1,
      Math.floor(clamp01(localProgress) * words.length)
    );
    ctx.fillStyle = isDark ? 'rgba(245,242,234,0.12)' : 'rgba(32,41,35,0.08)';
    ctx.fillRect(CONTENT_X, boxY, CONTENT_W, boxH);

    // Draw first line with active word tint
    const joined = lines.join(' ');
    const displayWords = joined.split(/\s+/);
    let totalW = 0;
    const widths = displayWords.map((w) => {
      const ww = ctx.measureText(w + ' ').width;
      totalW += ww;
      return ww;
    });
    let cursorX = CONTENT_X + Math.max(24, (CONTENT_W - Math.min(CONTENT_W - 48, totalW)) / 2);
    let cursorY = boxY + 48;
    const maxLineX = CONTENT_X + CONTENT_W - 24;
    ctx.textAlign = 'left';

    displayWords.forEach((word, i) => {
      if (cursorX + widths[i] > maxLineX && cursorX > CONTENT_X + 30) {
        cursorX = CONTENT_X + 28;
        cursorY += lineHeight;
      }
      if (cursorY <= boxY + boxH - 12) {
        if (i === activeWordIdx) {
          ctx.fillStyle = palette.highlight;
          ctx.fillRect(cursorX - 5, cursorY - 31, widths[i] - 4, 39);
          ctx.fillStyle = '#202923';
        } else {
          ctx.fillStyle = isDark ? '#F5F2EA' : palette.ink;
        }
        ctx.fillText(word, cursorX, cursorY);
      }
      cursorX += widths[i];
    });
  }

  ctx.restore();
}

function renderSingleSceneLayer(
  ctx: CanvasRenderingContext2D,
  scene: StudioTimelineScene,
  totalScenes: number,
  globalProgress: number,
  localTimeSec: number,
  localProgress: number,
  project: StudioProject,
  paperPattern: CanvasPattern | null,
  collegeLogo: HTMLImageElement | null
): void {
  const palette = resolvePalette(project);
  const series = SERIES_REGISTRY[project.seriesId];
  const isDark = Boolean(scene.darkPlate || scene.visualAsset === 'dark-spotlight');
  const { WIDTH, HEIGHT } = VIDEO_SPECS;

  drawVisualBackdrop(ctx, scene, palette, localProgress);

  if (paperPattern) {
    ctx.save();
    ctx.globalAlpha = isDark ? 0.04 : 0.05;
    ctx.fillStyle = paperPattern;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  // Editorial corner registration ticks
  const lineColor = isDark ? 'rgba(245, 242, 234, 0.18)' : 'rgba(32, 41, 35, 0.14)';
  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  const tick = 20;
  const topY = 204;
  const botY = 1574;
  ctx.beginPath();
  ctx.moveTo(CONTENT_X, topY + tick);
  ctx.lineTo(CONTENT_X, topY);
  ctx.lineTo(CONTENT_X + tick, topY);
  ctx.moveTo(CONTENT_RIGHT - tick, topY);
  ctx.lineTo(CONTENT_RIGHT, topY);
  ctx.lineTo(CONTENT_RIGHT, topY + tick);
  ctx.moveTo(CONTENT_X, botY - tick);
  ctx.lineTo(CONTENT_X, botY);
  ctx.lineTo(CONTENT_X + tick, botY);
  ctx.moveTo(CONTENT_RIGHT - tick, botY);
  ctx.lineTo(CONTENT_RIGHT, botY);
  ctx.lineTo(CONTENT_RIGHT, botY - tick);
  ctx.stroke();

  // Institutional Masthead: College Logo + IELTS Alchemy
  const logoTopY = 228;
  if (collegeLogo && collegeLogo.complete && collegeLogo.naturalWidth > 0) {
    const aspect = collegeLogo.naturalWidth / Math.max(1, collegeLogo.naturalHeight);
    if (isDark) {
      const plateW = 244;
      const plateH = 72;
      ctx.fillStyle = EDITORIAL_PALETTE.ivory;
      ctx.fillRect(CONTENT_X, logoTopY - 6, plateW, plateH);
      const innerH = 56;
      const innerW = Math.min(plateW - 22, innerH * aspect);
      ctx.drawImage(
        collegeLogo,
        CONTENT_X + (plateW - innerW) / 2,
        logoTopY - 6 + (plateH - innerH) / 2,
        innerW,
        innerH
      );
    } else {
      const logoH = 60;
      ctx.drawImage(collegeLogo, CONTENT_X, logoTopY, logoH * aspect, logoH);
    }
  }

  // IELTS Alchemy wordmark on right
  setFont(ctx, EDITORIAL_FONTS.brand, 38, 700);
  ctx.textAlign = 'right';
  const alchemyW = ctx.measureText('Alchemy').width;
  ctx.fillStyle = isDark ? palette.highlight : palette.accent;
  ctx.fillText('Alchemy', CONTENT_RIGHT, logoTopY + 46);
  ctx.fillStyle = isDark ? '#F5F2EA' : palette.ink;
  ctx.fillText('IELTS ', CONTENT_RIGHT - alchemyW, logoTopY + 46);
  ctx.textAlign = 'left';

  // Masthead divider & metadata
  ctx.strokeStyle = lineColor;
  ctx.beginPath();
  ctx.moveTo(CONTENT_X, 314);
  ctx.lineTo(CONTENT_RIGHT, 314);
  ctx.stroke();

  setFont(ctx, EDITORIAL_FONTS.mono, 21, 500);
  ctx.fillStyle = isDark ? palette.highlight : palette.accent;
  ctx.fillText(
    `${scene.numberLabel} / ${String(totalScenes).padStart(2, '0')} · ${series.shortDay}`,
    CONTENT_X,
    348
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = isDark ? 'rgba(245,242,234,0.72)' : '#697569';
  ctx.fillText(series.seriesName.toUpperCase(), CONTENT_RIGHT, 348);
  ctx.textAlign = 'left';
  ctx.restore();

  // Motion reveal curves per animation preference
  const enterT = segmentProgress(localTimeSec, 0.08, 0.55, easeOutQuart);
  const subT = segmentProgress(localTimeSec, 0.4, 0.5, easeOutCubic);
  const offsetY =
    scene.animation === 'kinetic-slide'
      ? (1 - enterT) * 56
      : scene.animation === 'snappy-pop'
        ? (1 - enterT) * 28
        : (1 - enterT) * 20;

  // Kicker label
  ctx.save();
  ctx.globalAlpha = enterT;
  setFont(ctx, EDITORIAL_FONTS.mono, 23, 500);
  ctx.fillStyle = isDark ? palette.highlight : palette.accent;
  ctx.fillText(scene.kicker.toUpperCase(), CONTENT_X, 515 + offsetY * 0.5);

  // Accent bar under kicker
  ctx.fillStyle = isDark ? palette.highlight : palette.accent;
  ctx.fillRect(CONTENT_X, 535, 84 * enterT, 4);

  // Main Headline (supports typewriter reveal and highlight spans)
  const rawHeadline = scene.headline.trim() || scene.title;
  const visibleHeadline =
    scene.animation === 'typewriter-reveal'
      ? rawHeadline.slice(
          0,
          Math.max(1, Math.floor(rawHeadline.length * Math.min(1, localProgress * 1.8)))
        )
      : rawHeadline;

  const isLongHeadline = rawHeadline.length > 72;
  const maxFont = isLongHeadline ? 58 : 82;
  const minFont = 40;
  const { fontSize } = fitFontSize(
    rawHeadline,
    CONTENT_W,
    5,
    maxFont,
    minFont,
    (size, sample) => {
      setFont(ctx, EDITORIAL_FONTS.display, size, 700);
      return ctx.measureText(sample).width;
    },
    true
  );
  setFont(ctx, EDITORIAL_FONTS.display, fontSize, 700);
  const lineH = Math.round(fontSize * 1.18);

  const highlightTargets = scene.highlightPhrase
    ? [scene.highlightPhrase]
    : [];
  const wrapped = wrapHighlightedLines(
    visibleHeadline,
    highlightTargets,
    CONTENT_W,
    (sample) => ctx.measureText(sample).width
  );
  const headlineStartY = 625 + offsetY;

  wrapped.slice(0, 6).forEach((line, lineIdx) => {
    let cursorX = CONTENT_X;
    const y = headlineStartY + lineIdx * lineH;
    for (const seg of line.tokens) {
      const segW = ctx.measureText(seg.text).width;
      if (seg.highlighted && seg.text.trim()) {
        ctx.fillStyle = isDark ? 'rgba(217,172,98,0.28)' : palette.accentSoft;
        ctx.fillRect(cursorX - 6, y - fontSize + 10, segW + 12, fontSize + 8);
        ctx.fillStyle = isDark ? palette.highlight : palette.accent;
      } else {
        ctx.fillStyle = isDark ? '#F5F2EA' : palette.ink;
      }
      ctx.fillText(seg.text, cursorX, y);
      cursorX += segW;
    }
  });

  // Supporting subtext
  const subY = headlineStartY + Math.min(6, wrapped.length) * lineH + 54;
  if (scene.subtext.trim()) {
    ctx.globalAlpha = subT;
    setFont(ctx, EDITORIAL_FONTS.body, 36, 400);
    ctx.fillStyle = isDark ? 'rgba(245, 242, 234, 0.86)' : 'rgba(32, 41, 35, 0.8)';
    const subLines = wrapTextLines(
      scene.subtext.trim(),
      CONTENT_W,
      (sample) => ctx.measureText(sample).width
    );
    subLines.slice(0, 4).forEach((l, idx) => {
      ctx.fillText(l, CONTENT_X, subY + idx * 50);
    });
  }

  // Optional secondary note (e.g., synonyms / alternate form)
  if (scene.secondaryText?.trim()) {
    ctx.globalAlpha = subT;
    setFont(ctx, EDITORIAL_FONTS.mono, 23, 500);
    ctx.fillStyle = isDark ? palette.highlight : palette.accent;
    ctx.fillText(scene.secondaryText.trim(), CONTENT_X, Math.min(1220, subY + 190));
  }

  ctx.restore();

  // Character / Host Badge
  drawCharacterEmblem(
    ctx,
    scene.characterCue,
    CONTENT_X,
    1215,
    palette,
    isDark,
    subT
  );

  // Synchronized Subtitles
  drawSynchronizedSubtitles(
    ctx,
    scene.subtitleText || scene.narrationText,
    project.creative.subtitleStyle,
    localProgress,
    palette,
    isDark
  );

  // Bottom progress rail across all scenes
  ctx.save();
  const railY = 1525;
  ctx.fillStyle = isDark ? 'rgba(245,242,234,0.16)' : 'rgba(32,41,35,0.12)';
  ctx.fillRect(CONTENT_X, railY, CONTENT_W, 6);
  ctx.fillStyle = isDark ? palette.highlight : palette.accent;
  ctx.fillRect(CONTENT_X, railY, CONTENT_W * clamp01(globalProgress), 6);

  setFont(ctx, EDITORIAL_FONTS.mono, 18, 500);
  ctx.fillStyle = isDark ? 'rgba(245,242,234,0.62)' : '#707D70';
  ctx.fillText(project.meta.title.toUpperCase().slice(0, 38), CONTENT_X, 1558);
  ctx.textAlign = 'right';
  ctx.fillText('1080×1920 · 30 FPS', CONTENT_RIGHT, 1558);
  ctx.restore();
}

export class StudioCanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bufferCanvas: HTMLCanvasElement;
  private readonly bufferCtx: CanvasRenderingContext2D;
  private readonly paperPattern: CanvasPattern | null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.width = VIDEO_SPECS.WIDTH;
    this.canvas.height = VIDEO_SPECS.HEIGHT;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Unable to initialize 2D canvas context.');
    this.ctx = ctx;

    this.bufferCanvas = document.createElement('canvas');
    this.bufferCanvas.width = VIDEO_SPECS.WIDTH;
    this.bufferCanvas.height = VIDEO_SPECS.HEIGHT;
    const bctx = this.bufferCanvas.getContext('2d', { alpha: false });
    if (!bctx) throw new Error('Unable to initialize transition buffer canvas.');
    this.bufferCtx = bctx;

    const tile = getPaperGrainTile();
    this.paperPattern = tile ? this.ctx.createPattern(tile, 'repeat') : null;

    if (!cachedLogoImg) {
      void loadCollegeLogoImage().then((img) => {
        cachedLogoImg = img;
      });
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public renderAtTime(
    timeline: StudioTimelinePlan,
    project: StudioProject,
    timeSec: number,
    showSafeAreaGuide = false
  ): StudioActiveFrame {
    const frame = getStudioFrameAtTime(timeline, timeSec);
    const totalScenes = timeline.scenes.length;

    const needsTransition =
      frame.previousScene !== null &&
      frame.transitionProgress < 1 &&
      frame.scene.transition !== 'cut';

    if (needsTransition && frame.previousScene) {
      const t = easeOutCubic(frame.transitionProgress);
      // Render outgoing scene to primary canvas
      renderSingleSceneLayer(
        this.ctx,
        frame.previousScene,
        totalScenes,
        frame.globalProgress,
        frame.previousScene.durationSec,
        1,
        project,
        this.paperPattern,
        cachedLogoImg
      );
      // Render incoming scene to offscreen buffer
      renderSingleSceneLayer(
        this.bufferCtx,
        frame.scene,
        totalScenes,
        frame.globalProgress,
        frame.localTimeSec,
        frame.localProgress,
        project,
        this.paperPattern,
        cachedLogoImg
      );

      this.ctx.save();
      if (frame.scene.transition === 'crossfade') {
        this.ctx.globalAlpha = t;
        this.ctx.drawImage(this.bufferCanvas, 0, 0);
      } else if (frame.scene.transition === 'slide-up') {
        const yOff = Math.round((1 - t) * VIDEO_SPECS.HEIGHT * 0.22);
        this.ctx.globalAlpha = t;
        this.ctx.drawImage(this.bufferCanvas, 0, yOff);
      } else if (frame.scene.transition === 'wipe-line') {
        const wipeH = Math.round(VIDEO_SPECS.HEIGHT * t);
        this.ctx.beginPath();
        this.ctx.rect(0, 0, VIDEO_SPECS.WIDTH, wipeH);
        this.ctx.clip();
        this.ctx.drawImage(this.bufferCanvas, 0, 0);
      }
      this.ctx.restore();
    } else {
      renderSingleSceneLayer(
        this.ctx,
        frame.scene,
        totalScenes,
        frame.globalProgress,
        frame.localTimeSec,
        frame.localProgress,
        project,
        this.paperPattern,
        cachedLogoImg
      );
    }

    if (showSafeAreaGuide) {
      this.ctx.save();
      this.ctx.strokeStyle = 'rgba(217, 172, 98, 0.85)';
      this.ctx.lineWidth = 3;
      this.ctx.setLineDash([12, 10]);
      this.ctx.strokeRect(
        VIDEO_SPECS.SAFE_LEFT,
        VIDEO_SPECS.SAFE_TOP,
        VIDEO_SPECS.WIDTH - VIDEO_SPECS.SAFE_LEFT - VIDEO_SPECS.SAFE_RIGHT,
        VIDEO_SPECS.HEIGHT - VIDEO_SPECS.SAFE_TOP - VIDEO_SPECS.SAFE_BOTTOM
      );
      this.ctx.setLineDash([]);
      this.ctx.restore();
    }

    return frame;
  }
}
