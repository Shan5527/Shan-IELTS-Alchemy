import type { LexiContentState } from '../types/content';
import { VIDEO_SPECS, type ActiveSceneFrame } from '../types/scene';
import {
  extractHookHighlightPhrase,
  extractKeyMeaningPhrases,
  fitFontSize,
  wrapHighlightedLines,
  wrapTextLines,
  type WrappedHighlightLine,
} from '../engine/textLayout';
import { clamp01, easeOutCubic, easeOutQuart, segmentProgress } from '../engine/timeline';

export const EDITORIAL_PALETTE = {
  ivory: '#F5F2EA',
  charcoal: '#202923',
  forest: '#2E5A44',
  sage: '#899889',
  ochre: '#D9AC62',
  white: '#FFFFFF',
} as const;

export const EDITORIAL_FONTS = {
  display: '"Bricolage Grotesque", Georgia, serif',
  brand: '"Fraunces", Georgia, serif',
  body: '"Instrument Sans", system-ui, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
} as const;

export interface RenderOptions {
  showSafeAreaGuide?: boolean;
  paperPattern?: CanvasPattern | null;
  collegeLogo?: HTMLImageElement | null;
}

const CONTENT_X = VIDEO_SPECS.SAFE_LEFT; // 96
const CONTENT_RIGHT = VIDEO_SPECS.WIDTH - VIDEO_SPECS.SAFE_RIGHT; // 950
const CONTENT_W = CONTENT_RIGHT - CONTENT_X; // 854

function setFont(
  ctx: CanvasRenderingContext2D,
  family: string,
  size: number,
  weight: number | string = 400
): void {
  ctx.font = `${weight} ${size}px ${family}`;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: 'left' | 'right' | 'center' = 'left'
): void {
  if (letterSpacing === 0) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
    return;
  }

  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * letterSpacing;

  let cursor = x;
  if (align === 'right') cursor = x - totalWidth;
  if (align === 'center') cursor = x - totalWidth / 2;

  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + letterSpacing;
  }
}

function drawEditorialFrame(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState,
  isDarkPlate: boolean,
  options: RenderOptions
): void {
  const { WIDTH, HEIGHT } = VIDEO_SPECS;

  // Base paper or charcoal editorial ground
  ctx.fillStyle = isDarkPlate ? EDITORIAL_PALETTE.charcoal : EDITORIAL_PALETTE.ivory;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle paper grain overlay
  if (options.paperPattern) {
    ctx.save();
    ctx.globalAlpha = isDarkPlate ? 0.045 : 0.055;
    ctx.fillStyle = options.paperPattern;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  // Subtle architectural outer hairline margin
  const lineColor = isDarkPlate
    ? 'rgba(245, 242, 234, 0.16)'
    : 'rgba(32, 41, 35, 0.14)';
  const accentColor = isDarkPlate
    ? EDITORIAL_PALETTE.ochre
    : EDITORIAL_PALETTE.forest;
  const mutedColor = isDarkPlate
    ? 'rgba(245, 242, 234, 0.62)'
    : EDITORIAL_PALETTE.sage;

  // Corner registration ticks framing the editorial safe stage
  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  const tick = 20;
  const topY = 204;
  const botY = 1574;

  // Top-left tick
  ctx.beginPath();
  ctx.moveTo(CONTENT_X, topY + tick);
  ctx.lineTo(CONTENT_X, topY);
  ctx.lineTo(CONTENT_X + tick, topY);
  // Top-right tick
  ctx.moveTo(CONTENT_RIGHT - tick, topY);
  ctx.lineTo(CONTENT_RIGHT, topY);
  ctx.lineTo(CONTENT_RIGHT, topY + tick);
  // Bottom-left tick
  ctx.moveTo(CONTENT_X, botY - tick);
  ctx.lineTo(CONTENT_X, botY);
  ctx.lineTo(CONTENT_X + tick, botY);
  // Bottom-right tick
  ctx.moveTo(CONTENT_RIGHT - tick, botY);
  ctx.lineTo(CONTENT_RIGHT, botY);
  ctx.lineTo(CONTENT_RIGHT, botY - tick);
  ctx.stroke();

  // Institutional Masthead: College Logo (left) + IELTS Alchemy in Fraunces (right)
  const logo = options.collegeLogo;
  const logoTopY = 228;
  if (logo && logo.complete && logo.naturalWidth > 0) {
    const aspect = logo.naturalWidth / Math.max(1, logo.naturalHeight);
    if (isDarkPlate) {
      // Mount logo on a clean warm-ivory institutional plate so dark lettering stays crisp
      const plateW = 248;
      const plateH = 74;
      ctx.fillStyle = EDITORIAL_PALETTE.ivory;
      ctx.fillRect(CONTENT_X, logoTopY - 6, plateW, plateH);
      const innerH = 58;
      const innerW = Math.min(plateW - 22, innerH * aspect);
      const drawX = CONTENT_X + (plateW - innerW) / 2;
      const drawY = logoTopY - 6 + (plateH - innerH) / 2;
      ctx.drawImage(logo, drawX, drawY, innerW, innerH);
    } else {
      const logoH = 62;
      const logoW = logoH * aspect;
      ctx.drawImage(logo, CONTENT_X, logoTopY, logoW, logoH);
    }
  }

  // Brand Name "IELTS Alchemy" set in Fraunces editorial serif
  ctx.textBaseline = 'alphabetic';
  setFont(ctx, EDITORIAL_FONTS.brand, 38, 600);
  const part1 = 'IELTS ';
  const part2 = 'Alchemy';
  const w1 = ctx.measureText(part1).width;
  const w2 = ctx.measureText(part2).width;
  const brandStartX = CONTENT_RIGHT - (w1 + w2);
  const brandBaselineY = 272;

  ctx.fillStyle = isDarkPlate
    ? EDITORIAL_PALETTE.ivory
    : EDITORIAL_PALETTE.charcoal;
  ctx.fillText(part1, brandStartX, brandBaselineY);

  ctx.fillStyle = isDarkPlate
    ? EDITORIAL_PALETTE.ochre
    : EDITORIAL_PALETTE.forest;
  ctx.fillText(part2, brandStartX + w1, brandBaselineY);

  // Masthead hairline divider
  ctx.fillStyle = lineColor;
  ctx.fillRect(CONTENT_X, 310, CONTENT_W, 1.5);

  // Folio metadata sub-row
  const folioY = 346;
  setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
  ctx.fillStyle = accentColor;
  drawTrackedText(ctx, `${frame.scene.numberLabel} / 05`, CONTENT_X, folioY, 2.5, 'left');

  ctx.fillStyle = mutedColor;
  const categoryLabel =
    content.type === 'vocabulary' ? 'IELTS VOCABULARY' : 'IELTS IDIOM';
  drawTrackedText(ctx, categoryLabel, CONTENT_RIGHT, folioY, 3, 'right');

  // Top folio hairline divider
  ctx.fillStyle = lineColor;
  ctx.fillRect(CONTENT_X, folioY + 20, CONTENT_W, 1.5);

  // Bottom 5-segment editorial progress rule
  const barY = 1538;
  const segGap = 14;
  const segCount = 5;
  const segW = (CONTENT_W - segGap * (segCount - 1)) / segCount;

  for (let i = 0; i < segCount; i++) {
    const sx = CONTENT_X + i * (segW + segGap);
    ctx.fillStyle = isDarkPlate
      ? 'rgba(245, 242, 234, 0.16)'
      : 'rgba(32, 41, 35, 0.13)';
    ctx.fillRect(sx, barY, segW, 4);

    let fillRatio = 0;
    if (i < frame.scene.index) fillRatio = 1;
    else if (i === frame.scene.index) fillRatio = clamp01(frame.localProgress);

    if (fillRatio > 0) {
      ctx.fillStyle = isDarkPlate
        ? EDITORIAL_PALETTE.ochre
        : EDITORIAL_PALETTE.forest;
      ctx.fillRect(sx, barY, segW * fillRatio, 4);
    }
  }

  ctx.restore();
}

function drawHighlightedWrappedBlock(
  ctx: CanvasRenderingContext2D,
  lines: WrappedHighlightLine[],
  x: number,
  startY: number,
  lineHeight: number,
  plainFont: { family: string; size: number; weight: number },
  highlightFont: { family: string; size: number; weight: number },
  colors: {
    plainText: string;
    highlightText: string;
    highlightBg?: string;
    highlightUnderline?: string;
  },
  revealProgress: number,
  highlightSweep: number
): number {
  let y = startY;
  const totalLines = Math.max(1, lines.length);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineDelay = (i / totalLines) * 0.35;
    const lineProg = easeOutCubic(clamp01((revealProgress - lineDelay) / 0.65));
    const offsetY = (1 - lineProg) * 24;

    ctx.save();
    ctx.globalAlpha = lineProg;

    let cursorX = x;
    for (const token of line.tokens) {
      if (token.highlighted) {
        setFont(ctx, highlightFont.family, highlightFont.size, highlightFont.weight);
      } else {
        setFont(ctx, plainFont.family, plainFont.size, plainFont.weight);
      }

      const tokenW = ctx.measureText(token.text).width;

      if (token.highlighted && token.text.trim().length > 0) {
        const sweepW = tokenW * clamp01(highlightSweep);
        if (colors.highlightBg && sweepW > 0) {
          ctx.fillStyle = colors.highlightBg;
          const padX = 8;
          const bgH = highlightFont.size * 1.06;
          ctx.fillRect(
            cursorX - padX * 0.5,
            y + offsetY - highlightFont.size * 0.84,
            sweepW + padX,
            bgH
          );
        }
        if (colors.highlightUnderline && sweepW > 0) {
          ctx.fillStyle = colors.highlightUnderline;
          ctx.fillRect(cursorX, y + offsetY + 10, sweepW, 5);
        }
        ctx.fillStyle = colors.highlightText;
      } else {
        ctx.fillStyle = colors.plainText;
      }

      ctx.textBaseline = 'alphabetic';
      ctx.fillText(token.text, cursorX, y + offsetY);
      cursorX += tokenW;
    }

    ctx.restore();
    y += lineHeight;
  }

  return y;
}

function renderScene01Hook(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState
): void {
  const t = frame.localTimeSec;
  const labelProg = segmentProgress(t, 0.06, 0.55, easeOutCubic);
  const headlineProg = segmentProgress(t, 0.16, 0.9, easeOutQuart);
  const sweepProg = segmentProgress(t, 0.65, 0.75, easeOutCubic);
  const ruleProg = segmentProgress(t, 0.35, 0.7, easeOutQuart);

  const hookText =
    content.type === 'vocabulary'
      ? content.vocabulary.hookText.trim() || 'Want to sound more articulate in IELTS?'
      : content.idiom.hookText.trim() ||
        'Looking for a natural way to start a conversation?';

  const highlights = extractHookHighlightPhrase(hookText, content.type);

  // Measure & auto-fit hook headline
  let fontSize = 96;
  let lines: WrappedHighlightLine[] = [];
  while (fontSize >= 56) {
    const measureP = (s: string) => {
      setFont(ctx, EDITORIAL_FONTS.display, fontSize, 600);
      return ctx.measureText(s).width;
    };
    const measureH = (s: string) => {
      setFont(ctx, EDITORIAL_FONTS.display, fontSize, 700);
      return ctx.measureText(s).width;
    };
    lines = wrapHighlightedLines(hookText, highlights, CONTENT_W, measureP, measureH);
    if (lines.length <= 5) break;
    fontSize -= 4;
  }

  const lineHeight = Math.round(fontSize * 1.2);
  const totalBlockH = lines.length * lineHeight;
  const stageCenterY = 910;
  const startY = Math.max(540, stageCenterY - totalBlockH / 2 + fontSize * 0.45);

  // Introductory label above headline
  ctx.save();
  ctx.globalAlpha = labelProg;
  const labelY = startY - fontSize - 52 + (1 - labelProg) * 14;
  setFont(ctx, EDITORIAL_FONTS.mono, 24, 500);
  ctx.fillStyle = EDITORIAL_PALETTE.forest;
  drawTrackedText(
    ctx,
    content.type === 'vocabulary'
      ? '01 · LEXICAL UPGRADE'
      : '01 · NATURAL EXPRESSION',
    CONTENT_X,
    labelY,
    3.5
  );

  // Thin ochre accent rule under label
  ctx.fillStyle = EDITORIAL_PALETTE.ochre;
  ctx.fillRect(CONTENT_X, labelY + 20, 96 * ruleProg, 4);
  ctx.restore();

  // Headline with subtle highlight sweep
  const endY = drawHighlightedWrappedBlock(
    ctx,
    lines,
    CONTENT_X,
    startY,
    lineHeight,
    { family: EDITORIAL_FONTS.display, size: fontSize, weight: 600 },
    { family: EDITORIAL_FONTS.display, size: fontSize, weight: 700 },
    {
      plainText: EDITORIAL_PALETTE.charcoal,
      highlightText: EDITORIAL_PALETTE.forest,
      highlightBg: 'rgba(217, 172, 98, 0.34)',
    },
    headlineProg,
    sweepProg
  );

  // Quiet editorial footer cue below headline
  const cueProg = segmentProgress(t, 0.9, 0.65, easeOutCubic);
  ctx.save();
  ctx.globalAlpha = cueProg * 0.78;
  const cueY = Math.min(1440, endY + 56);
  ctx.fillStyle = 'rgba(32, 41, 35, 0.22)';
  ctx.fillRect(CONTENT_X, cueY - 26, CONTENT_W * ruleProg, 1.5);
  setFont(ctx, EDITORIAL_FONTS.body, 32, 500);
  ctx.fillStyle = EDITORIAL_PALETTE.charcoal;
  ctx.fillText(
    content.type === 'vocabulary'
      ? 'One precision word for Band 8+ communication.'
      : 'One authentic idiom for fluent speaking.',
    CONTENT_X,
    cueY + 26
  );
  ctx.restore();
}

function renderScene02Term(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState
): void {
  const t = frame.localTimeSec;
  const idProg = segmentProgress(t, 0.05, 0.5, easeOutCubic);
  const wordProg = segmentProgress(t, 0.15, 0.8, easeOutQuart);
  const barProg = segmentProgress(t, 0.45, 0.7, easeOutQuart);
  const metaProg = segmentProgress(t, 0.75, 0.65, easeOutCubic);

  // Subtle geometric editorial frame accent in forest green
  ctx.save();
  ctx.globalAlpha = idProg * 0.12;
  ctx.strokeStyle = EDITORIAL_PALETTE.forest;
  ctx.lineWidth = 2;
  ctx.strokeRect(CONTENT_X, 520, CONTENT_W, 740);
  ctx.restore();

  const innerX = CONTENT_X + 44;
  const innerW = CONTENT_W - 88;

  // Section identifier
  ctx.save();
  ctx.globalAlpha = idProg;
  setFont(ctx, EDITORIAL_FONTS.mono, 24, 500);
  ctx.fillStyle = EDITORIAL_PALETTE.forest;
  drawTrackedText(
    ctx,
    content.type === 'vocabulary' ? '02 · KEY VOCABULARY' : '02 · IDIOMATIC PHRASE',
    innerX,
    604 + (1 - idProg) * 12,
    3.5
  );
  ctx.restore();

  if (content.type === 'vocabulary') {
    const word = content.vocabulary.word.trim() || 'Eloquent';
    const fitted = fitFontSize(
      word,
      innerW,
      2,
      138,
      58,
      (size, sample) => {
        setFont(ctx, EDITORIAL_FONTS.display, size, 700);
        return ctx.measureText(sample).width;
      },
      true
    );

    const lineH = Math.round(fitted.fontSize * 1.1);
    const wordStartY = fitted.lines.length === 1 ? 845 : 790;

    ctx.save();
    ctx.globalAlpha = wordProg;
    setFont(ctx, EDITORIAL_FONTS.display, fitted.fontSize, 700);
    ctx.fillStyle = EDITORIAL_PALETTE.charcoal;
    ctx.textBaseline = 'alphabetic';
    let lastLineW = 0;
    fitted.lines.forEach((line, idx) => {
      const y = wordStartY + idx * lineH + (1 - wordProg) * 28;
      ctx.fillText(line, innerX, y);
      lastLineW = ctx.measureText(line).width;
    });

    // Forest green dominant highlight bar beneath target word
    const barY = wordStartY + (fitted.lines.length - 1) * lineH + 28;
    ctx.fillStyle = EDITORIAL_PALETTE.forest;
    ctx.fillRect(innerX, barY, Math.min(innerW, Math.max(180, lastLineW)) * barProg, 10);
    ctx.restore();

    // Pronunciation + Part of speech metadata row
    ctx.save();
    ctx.globalAlpha = metaProg;
    const metaY = barY + 96 + (1 - metaProg) * 16;

    const pron = content.vocabulary.pronunciation.trim();
    const pos = content.vocabulary.partOfSpeech;

    if (pron) {
      setFont(ctx, EDITORIAL_FONTS.mono, 36, 400);
      ctx.fillStyle = EDITORIAL_PALETTE.forest;
      ctx.fillText(pron, innerX, metaY);

      // Hairline divider then Part of Speech
      ctx.fillStyle = 'rgba(32, 41, 35, 0.16)';
      ctx.fillRect(innerX, metaY + 34, innerW, 1.5);

      setFont(ctx, EDITORIAL_FONTS.mono, 20, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.sage;
      drawTrackedText(ctx, 'PART OF SPEECH', innerX, metaY + 76, 3);

      setFont(ctx, EDITORIAL_FONTS.body, 38, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.charcoal;
      ctx.fillText(pos, innerX, metaY + 126);
    } else {
      setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.sage;
      drawTrackedText(ctx, 'PART OF SPEECH', innerX, metaY, 3);

      setFont(ctx, EDITORIAL_FONTS.body, 42, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.charcoal;
      ctx.fillText(pos, innerX, metaY + 54);
    }
    ctx.restore();
  } else {
    const idiom = content.idiom.idiom.trim() || 'Break the ice';
    const fitted = fitFontSize(
      idiom,
      innerW,
      4,
      116,
      56,
      (size, sample) => {
        setFont(ctx, EDITORIAL_FONTS.display, size, 700);
        return ctx.measureText(sample).width;
      },
      true
    );

    const lineH = Math.round(fitted.fontSize * 1.16);
    const totalH = fitted.lines.length * lineH;
    const startY = Math.max(720, 880 - totalH / 2 + fitted.fontSize * 0.45);

    ctx.save();
    ctx.globalAlpha = wordProg;
    setFont(ctx, EDITORIAL_FONTS.display, fitted.fontSize, 700);
    ctx.textBaseline = 'alphabetic';

    fitted.lines.forEach((line, idx) => {
      const lineDelay = idx * 0.14;
      const lp = easeOutQuart(clamp01((wordProg - lineDelay) / (1 - lineDelay * 0.6)));
      const y = startY + idx * lineH + (1 - lp) * 26;
      // Highlight final line in Forest Green for strong editorial anchor
      ctx.fillStyle =
        idx === fitted.lines.length - 1
          ? EDITORIAL_PALETTE.forest
          : EDITORIAL_PALETTE.charcoal;
      ctx.fillText(line, innerX, y);
    });

    const barY = startY + (fitted.lines.length - 1) * lineH + 34;
    ctx.fillStyle = EDITORIAL_PALETTE.forest;
    ctx.fillRect(innerX, barY, 220 * barProg, 8);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = metaProg;
    const metaY = Math.min(1195, barY + 78);
    setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
    ctx.fillStyle = EDITORIAL_PALETTE.sage;
    drawTrackedText(ctx, 'ENGLISH IDIOM · NATURAL COLLOCATION', innerX, metaY, 3);
    ctx.restore();
  }
}

function renderScene03Meaning(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState
): void {
  const t = frame.localTimeSec;
  const headProg = segmentProgress(t, 0.06, 0.5, easeOutCubic);
  const bodyProg = segmentProgress(t, 0.2, 0.9, easeOutQuart);
  const sweepProg = segmentProgress(t, 0.75, 0.75, easeOutCubic);

  const term =
    content.type === 'vocabulary'
      ? content.vocabulary.word.trim()
      : content.idiom.idiom.trim();
  const meaning =
    content.type === 'vocabulary'
      ? content.vocabulary.meaning.trim()
      : content.idiom.meaning.trim();

  const highlights = extractKeyMeaningPhrases(meaning);

  // Header row: MEANING + subtle term echo
  ctx.save();
  ctx.globalAlpha = headProg;
  const headerY = 560 + (1 - headProg) * 14;
  setFont(ctx, EDITORIAL_FONTS.mono, 26, 500);
  ctx.fillStyle = EDITORIAL_PALETTE.forest;
  drawTrackedText(ctx, 'MEANING', CONTENT_X, headerY, 4.5, 'left');

  if (term) {
    setFont(ctx, EDITORIAL_FONTS.display, 30, 600);
    ctx.fillStyle = EDITORIAL_PALETTE.sage;
    ctx.textAlign = 'right';
    const truncated = term.length > 26 ? `${term.slice(0, 25)}…` : term;
    ctx.fillText(truncated, CONTENT_RIGHT, headerY);
    ctx.textAlign = 'left';
  }

  // Thin editorial rule
  ctx.fillStyle = 'rgba(32, 41, 35, 0.2)';
  ctx.fillRect(CONTENT_X, headerY + 28, CONTENT_W * headProg, 2);
  ctx.restore();

  // Fit meaning text comfortably
  let fontSize = 66;
  let lines: WrappedHighlightLine[] = [];
  while (fontSize >= 40) {
    const measureP = (s: string) => {
      setFont(ctx, EDITORIAL_FONTS.body, fontSize, 500);
      return ctx.measureText(s).width;
    };
    const measureH = (s: string) => {
      setFont(ctx, EDITORIAL_FONTS.body, fontSize, 600);
      return ctx.measureText(s).width;
    };
    lines = wrapHighlightedLines(meaning, highlights, CONTENT_W, measureP, measureH);
    if (lines.length <= 7) break;
    fontSize -= 3;
  }

  const lineHeight = Math.round(fontSize * 1.42);
  const startY = 720;

  drawHighlightedWrappedBlock(
    ctx,
    lines,
    CONTENT_X,
    startY,
    lineHeight,
    { family: EDITORIAL_FONTS.body, size: fontSize, weight: 500 },
    { family: EDITORIAL_FONTS.body, size: fontSize, weight: 600 },
    {
      plainText: EDITORIAL_PALETTE.charcoal,
      highlightText: EDITORIAL_PALETTE.charcoal,
      highlightBg: 'rgba(217, 172, 98, 0.32)',
      highlightUnderline: EDITORIAL_PALETTE.forest,
    },
    bodyProg,
    sweepProg
  );
}

function renderScene04Example(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState
): void {
  const t = frame.localTimeSec;
  const labelProg = segmentProgress(t, 0.05, 0.5, easeOutCubic);
  const plateProg = segmentProgress(t, 0.12, 0.65, easeOutQuart);
  const textProg = segmentProgress(t, 0.25, 0.95, easeOutQuart);
  const sweepProg = segmentProgress(t, 0.85, 0.75, easeOutCubic);

  const term =
    content.type === 'vocabulary'
      ? content.vocabulary.word.trim()
      : content.idiom.idiom.trim();
  const example =
    content.type === 'vocabulary'
      ? content.vocabulary.example.trim()
      : content.idiom.example.trim();

  // Label above plate
  ctx.save();
  ctx.globalAlpha = labelProg;
  setFont(ctx, EDITORIAL_FONTS.mono, 26, 500);
  ctx.fillStyle = EDITORIAL_PALETTE.forest;
  drawTrackedText(ctx, 'IN CONTEXT', CONTENT_X, 496 + (1 - labelProg) * 14, 4.5);
  ctx.restore();

  // Editorial white pull-quote surface with crisp hairline border
  const plateX = CONTENT_X;
  const plateY = 540;
  const plateW = CONTENT_W;
  const innerPadX = 52;
  const textW = plateW - innerPadX * 2;

  let fontSize = 60;
  let lines: WrappedHighlightLine[] = [];
  while (fontSize >= 38) {
    const measureP = (s: string) => {
      setFont(ctx, EDITORIAL_FONTS.body, fontSize, 400);
      return ctx.measureText(s).width;
    };
    const measureH = (s: string) => {
      setFont(ctx, EDITORIAL_FONTS.body, fontSize, 600);
      return ctx.measureText(s).width;
    };
    lines = wrapHighlightedLines(
      example,
      term ? [term] : [],
      textW,
      measureP,
      measureH
    );
    if (lines.length <= 7) break;
    fontSize -= 3;
  }

  const lineHeight = Math.round(fontSize * 1.46);
  const textBlockH = lines.length * lineHeight;
  const plateH = Math.min(860, Math.max(520, textBlockH + 270));

  ctx.save();
  ctx.globalAlpha = plateProg;
  const ySlide = (1 - plateProg) * 20;
  ctx.fillStyle = EDITORIAL_PALETTE.white;
  ctx.fillRect(plateX, plateY + ySlide, plateW, plateH);
  ctx.strokeStyle = 'rgba(32, 41, 35, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(plateX, plateY + ySlide, plateW, plateH);

  // Subtle top ochre rule on the editorial plate
  ctx.fillStyle = EDITORIAL_PALETTE.ochre;
  ctx.fillRect(plateX, plateY + ySlide, plateW * sweepProg, 5);

  // Sculptural opening quotation mark
  setFont(ctx, EDITORIAL_FONTS.display, 148, 700);
  ctx.fillStyle = EDITORIAL_PALETTE.ochre;
  ctx.fillText('“', plateX + innerPadX - 8, plateY + ySlide + 138);
  ctx.restore();

  const textStartY = plateY + 210;
  drawHighlightedWrappedBlock(
    ctx,
    lines,
    plateX + innerPadX,
    textStartY,
    lineHeight,
    { family: EDITORIAL_FONTS.body, size: fontSize, weight: 400 },
    { family: EDITORIAL_FONTS.body, size: fontSize, weight: 600 },
    {
      plainText: EDITORIAL_PALETTE.charcoal,
      highlightText: EDITORIAL_PALETTE.forest,
      highlightBg: 'rgba(217, 172, 98, 0.34)',
      highlightUnderline: EDITORIAL_PALETTE.forest,
    },
    textProg,
    sweepProg
  );

  // Target term citation at bottom of quote plate
  if (term) {
    const capProg = segmentProgress(t, 1.0, 0.6, easeOutCubic);
    ctx.save();
    ctx.globalAlpha = capProg;
    const capY = plateY + plateH - 44;
    ctx.fillStyle = 'rgba(32, 41, 35, 0.14)';
    ctx.fillRect(plateX + innerPadX, capY - 36, 48, 2);
    setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
    ctx.fillStyle = EDITORIAL_PALETTE.sage;
    drawTrackedText(ctx, term.toUpperCase(), plateX + innerPadX + 64, capY - 28, 2.5);
    ctx.restore();
  }
}

function renderScene05Takeaway(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState
): void {
  const t = frame.localTimeSec;
  const headProg = segmentProgress(t, 0.05, 0.5, easeOutCubic);
  const block1Prog = segmentProgress(t, 0.18, 0.75, easeOutQuart);
  const block2Prog = segmentProgress(t, 0.48, 0.75, easeOutQuart);
  const sigProg = segmentProgress(t, 0.85, 0.7, easeOutQuart);

  // Header
  ctx.save();
  ctx.globalAlpha = headProg;
  setFont(ctx, EDITORIAL_FONTS.mono, 26, 500);
  ctx.fillStyle = EDITORIAL_PALETTE.ochre;
  drawTrackedText(ctx, 'IELTS TAKEAWAY', CONTENT_X, 466 + (1 - headProg) * 14, 4.5);
  ctx.restore();

  let cursorY = 550;

  if (content.type === 'vocabulary') {
    const rawSynonyms = content.vocabulary.synonyms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const tip = content.vocabulary.ieltsTip.trim();

    if (rawSynonyms.length > 0) {
      ctx.save();
      ctx.globalAlpha = block1Prog;
      const yOff = (1 - block1Prog) * 18;
      setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.sage;
      drawTrackedText(ctx, 'SYNONYMS', CONTENT_X, cursorY + yOff, 3.5);
      cursorY += 64;

      const synLine = rawSynonyms.join('  ·  ');
      const fitted = fitFontSize(
        synLine,
        CONTENT_W,
        3,
        54,
        34,
        (size, sample) => {
          setFont(ctx, EDITORIAL_FONTS.display, size, 600);
          return ctx.measureText(sample).width;
        }
      );
      setFont(ctx, EDITORIAL_FONTS.display, fitted.fontSize, 600);
      ctx.fillStyle = EDITORIAL_PALETTE.ivory;
      const lh = Math.round(fitted.fontSize * 1.32);
      fitted.lines.forEach((line) => {
        ctx.fillText(line, CONTENT_X, cursorY + yOff);
        cursorY += lh;
      });
      ctx.restore();

      // Thin divider between synonyms and tip
      cursorY += 22;
      ctx.save();
      ctx.globalAlpha = block2Prog;
      ctx.fillStyle = 'rgba(245, 242, 234, 0.16)';
      ctx.fillRect(CONTENT_X, cursorY, CONTENT_W * block2Prog, 1.5);
      ctx.restore();
      cursorY += 68;
    }

    if (tip) {
      ctx.save();
      ctx.globalAlpha = block2Prog;
      const yOff = (1 - block2Prog) * 18;
      setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.ochre;
      drawTrackedText(ctx, 'EXAM USAGE TIP', CONTENT_X, cursorY + yOff, 3.5);
      cursorY += 58;

      const fittedTip = fitFontSize(
        tip,
        CONTENT_W,
        5,
        46,
        32,
        (size, sample) => {
          setFont(ctx, EDITORIAL_FONTS.body, size, 400);
          return ctx.measureText(sample).width;
        }
      );
      setFont(ctx, EDITORIAL_FONTS.body, fittedTip.fontSize, 400);
      ctx.fillStyle = 'rgba(245, 242, 234, 0.92)';
      const lh = Math.round(fittedTip.fontSize * 1.44);
      fittedTip.lines.forEach((line) => {
        ctx.fillText(line, CONTENT_X, cursorY + yOff);
        cursorY += lh;
      });
      ctx.restore();
    }

    if (rawSynonyms.length === 0 && !tip) {
      ctx.save();
      ctx.globalAlpha = block1Prog;
      setFont(ctx, EDITORIAL_FONTS.display, 58, 600);
      ctx.fillStyle = EDITORIAL_PALETTE.ivory;
      const recapLines = wrapTextLines(
        `Use "${content.vocabulary.word.trim()}" naturally in IELTS Speaking & Writing.`,
        CONTENT_W,
        (s) => ctx.measureText(s).width
      );
      recapLines.forEach((line) => {
        ctx.fillText(line, CONTENT_X, cursorY);
        cursorY += 78;
      });
      ctx.restore();
    }
  } else {
    const context = content.idiom.context.trim();
    const tip = content.idiom.ieltsTip.trim();

    if (context) {
      ctx.save();
      ctx.globalAlpha = block1Prog;
      const yOff = (1 - block1Prog) * 18;
      setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.sage;
      drawTrackedText(ctx, 'IDEAL CONTEXT', CONTENT_X, cursorY + yOff, 3.5);
      cursorY += 62;

      const fittedCtx = fitFontSize(
        context,
        CONTENT_W,
        3,
        52,
        34,
        (size, sample) => {
          setFont(ctx, EDITORIAL_FONTS.display, size, 600);
          return ctx.measureText(sample).width;
        }
      );
      setFont(ctx, EDITORIAL_FONTS.display, fittedCtx.fontSize, 600);
      ctx.fillStyle = EDITORIAL_PALETTE.ivory;
      const lh = Math.round(fittedCtx.fontSize * 1.32);
      fittedCtx.lines.forEach((line) => {
        ctx.fillText(line, CONTENT_X, cursorY + yOff);
        cursorY += lh;
      });
      ctx.restore();

      cursorY += 24;
      ctx.save();
      ctx.globalAlpha = block2Prog;
      ctx.fillStyle = 'rgba(245, 242, 234, 0.16)';
      ctx.fillRect(CONTENT_X, cursorY, CONTENT_W * block2Prog, 1.5);
      ctx.restore();
      cursorY += 68;
    }

    if (tip) {
      ctx.save();
      ctx.globalAlpha = block2Prog;
      const yOff = (1 - block2Prog) * 18;
      setFont(ctx, EDITORIAL_FONTS.mono, 22, 500);
      ctx.fillStyle = EDITORIAL_PALETTE.ochre;
      drawTrackedText(ctx, 'IELTS USAGE TIP', CONTENT_X, cursorY + yOff, 3.5);
      cursorY += 58;

      const fittedTip = fitFontSize(
        tip,
        CONTENT_W,
        5,
        46,
        32,
        (size, sample) => {
          setFont(ctx, EDITORIAL_FONTS.body, size, 400);
          return ctx.measureText(sample).width;
        }
      );
      setFont(ctx, EDITORIAL_FONTS.body, fittedTip.fontSize, 400);
      ctx.fillStyle = 'rgba(245, 242, 234, 0.92)';
      const lh = Math.round(fittedTip.fontSize * 1.44);
      fittedTip.lines.forEach((line) => {
        ctx.fillText(line, CONTENT_X, cursorY + yOff);
        cursorY += lh;
      });
      ctx.restore();
    }

    if (!context && !tip) {
      ctx.save();
      ctx.globalAlpha = block1Prog;
      setFont(ctx, EDITORIAL_FONTS.display, 54, 600);
      ctx.fillStyle = EDITORIAL_PALETTE.ivory;
      const recapLines = wrapTextLines(
        `Bring "${content.idiom.idiom.trim()}" into natural IELTS Speaking responses.`,
        CONTENT_W,
        (s) => ctx.measureText(s).width
      );
      recapLines.forEach((line) => {
        ctx.fillText(line, CONTENT_X, cursorY);
        cursorY += 74;
      });
      ctx.restore();
    }
  }

  // Consistent closing brand signature anchored inside Instagram Reels safe zone
  ctx.save();
  ctx.globalAlpha = sigProg;
  const sigY = 1384 + (1 - sigProg) * 14;
  ctx.fillStyle = EDITORIAL_PALETTE.ochre;
  ctx.fillRect(CONTENT_X, sigY - 52, 112 * sigProg, 4);

  setFont(ctx, EDITORIAL_FONTS.mono, 28, 500);
  ctx.fillStyle = 'rgba(245, 242, 234, 0.88)';
  drawTrackedText(ctx, 'EXPAND YOUR ENGLISH.', CONTENT_X, sigY, 5.2);

  setFont(ctx, EDITORIAL_FONTS.brand, 52, 700);
  const sigPart1 = 'IELTS ';
  const sigPart2 = 'Alchemy';
  const sw1 = ctx.measureText(sigPart1).width;
  ctx.fillStyle = EDITORIAL_PALETTE.ivory;
  ctx.fillText(sigPart1, CONTENT_X, sigY + 66);
  ctx.fillStyle = EDITORIAL_PALETTE.ochre;
  ctx.fillText(sigPart2, CONTENT_X + sw1, sigY + 66);
  ctx.restore();
}

function drawSafeAreaOverlay(ctx: CanvasRenderingContext2D): void {
  const { WIDTH, HEIGHT, SAFE_TOP, SAFE_BOTTOM, SAFE_LEFT, SAFE_RIGHT } = VIDEO_SPECS;

  ctx.save();
  // Shade Reels UI obstruction zones softly in preview only
  ctx.fillStyle = 'rgba(32, 41, 35, 0.08)';
  ctx.fillRect(0, 0, WIDTH, SAFE_TOP);
  ctx.fillRect(0, HEIGHT - SAFE_BOTTOM, WIDTH, SAFE_BOTTOM);
  ctx.fillRect(WIDTH - SAFE_RIGHT, SAFE_TOP, SAFE_RIGHT, HEIGHT - SAFE_TOP - SAFE_BOTTOM);

  // Dashed safe boundary
  ctx.strokeStyle = 'rgba(46, 90, 68, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.strokeRect(
    SAFE_LEFT,
    SAFE_TOP,
    WIDTH - SAFE_LEFT - SAFE_RIGHT,
    HEIGHT - SAFE_TOP - SAFE_BOTTOM
  );
  ctx.setLineDash([]);

  setFont(ctx, EDITORIAL_FONTS.mono, 20, 500);
  ctx.fillStyle = 'rgba(46, 90, 68, 0.8)';
  ctx.fillText('REELS SAFE AREA (PREVIEW GUIDE ONLY)', SAFE_LEFT + 14, SAFE_TOP - 14);
  ctx.restore();
}

/**
 * Renders any frame of the reusable 5-scene editorial template at 1080x1920.
 * Shared identically by both live preview and exported video rendering.
 */
export function renderEditorialTemplateFrame(
  ctx: CanvasRenderingContext2D,
  frame: ActiveSceneFrame,
  content: LexiContentState,
  options: RenderOptions = {}
): void {
  const isDarkPlate = frame.scene.id === 'takeaway';

  // Subtle cross-settle at the very end of each scene (except final frame of scene 05)
  const exitFade =
    frame.scene.index < 4 && frame.localProgress > 0.92
      ? 1 - clamp01((frame.localProgress - 0.92) / 0.08) * 0.25
      : 1;

  drawEditorialFrame(ctx, frame, content, isDarkPlate, options);

  ctx.save();
  ctx.globalAlpha = exitFade;

  switch (frame.scene.id) {
    case 'hook':
      renderScene01Hook(ctx, frame, content);
      break;
    case 'term':
      renderScene02Term(ctx, frame, content);
      break;
    case 'meaning':
      renderScene03Meaning(ctx, frame, content);
      break;
    case 'example':
      renderScene04Example(ctx, frame, content);
      break;
    case 'takeaway':
      renderScene05Takeaway(ctx, frame, content);
      break;
  }

  ctx.restore();

  if (options.showSafeAreaGuide) {
    drawSafeAreaOverlay(ctx);
  }
}
