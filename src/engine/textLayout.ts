import type { ContentType, LexiContentState } from '../types/content';

export type MeasureTextFn = (text: string) => number;

export interface HighlightToken {
  text: string;
  highlighted: boolean;
}

export interface WrappedHighlightLine {
  tokens: HighlightToken[];
  text: string;
  width: number;
}

/**
 * Wraps text strictly on word boundaries so words are never awkwardly split.
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measure: MeasureTextFn
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    const candidate = `${current} ${word}`;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

/**
 * Produces visually balanced line breaks for headlines and idiomatic expressions,
 * avoiding isolated single-word trailing lines ("orphans") whenever feasible.
 */
export function balanceHeadlineLines(
  text: string,
  maxWidth: number,
  measure: MeasureTextFn
): string[] {
  const greedy = wrapTextLines(text, maxWidth, measure);
  if (greedy.length <= 1) return greedy;

  // Binary search a tighter target width that preserves the same number of lines
  // so lines distribute evenly across the measure.
  const targetLineCount = greedy.length;
  let low = maxWidth * 0.45;
  let high = maxWidth;
  let best = greedy;

  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    const candidate = wrapTextLines(text, mid, measure);
    if (candidate.length <= targetLineCount) {
      best = candidate;
      high = mid;
    } else {
      low = mid;
    }
  }

  return best;
}

/**
 * Finds the largest font size between minSize and maxSize where wrapped text
 * fits within maxWidth (including the longest single word) and maxLines.
 */
export function fitFontSize(
  text: string,
  maxWidth: number,
  maxLines: number,
  maxSize: number,
  minSize: number,
  measureAtSize: (size: number, sample: string) => number,
  balanced = false
): { fontSize: number; lines: string[] } {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) {
    return { fontSize: maxSize, lines: [] };
  }

  let size = maxSize;
  while (size >= minSize) {
    const measure = (s: string) => measureAtSize(size, s);
    const widestWord = words.reduce((acc, w) => Math.max(acc, measure(w)), 0);
    if (widestWord <= maxWidth) {
      const lines = balanced
        ? balanceHeadlineLines(text, maxWidth, measure)
        : wrapTextLines(text, maxWidth, measure);
      if (lines.length <= maxLines) {
        return { fontSize: size, lines };
      }
    }
    size -= 2;
  }

  // If a single word still exceeds maxWidth at minSize, scale proportionally so it never clips
  let finalSize = minSize;
  const widestAtMin = words.reduce(
    (acc, w) => Math.max(acc, measureAtSize(minSize, w)),
    0
  );
  if (widestAtMin > maxWidth && widestAtMin > 0) {
    finalSize = Math.max(12, Math.floor((minSize * maxWidth) / widestAtMin));
  }

  const finalMeasure = (s: string) => measureAtSize(finalSize, s);
  const lines = balanced
    ? balanceHeadlineLines(text, maxWidth, finalMeasure)
    : wrapTextLines(text, maxWidth, finalMeasure);
  return { fontSize: finalSize, lines };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds flexible matching patterns for a target word or idiom so inflected forms
 * (e.g. "break the ice" matching "broke the ice" or "eloquent" matching "eloquently")
 * are highlighted accurately in example sentences.
 */
function buildHighlightRegex(phrases: string[]): RegExp | null {
  const cleaned = phrases
    .map((p) => p.trim().replace(/[.!?]+$/, ''))
    .filter((p) => p.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (cleaned.length === 0) return null;

  const patterns: string[] = [];
  for (const phrase of cleaned) {
    const words = phrase.split(/\s+/);
    if (words.length === 1) {
      const w = words[0];
      // Allow regular English suffixes on single words (s, es, ed, ing, ly)
      const stem = w.length >= 5 && w.endsWith('e') ? w.slice(0, -1) : w;
      if (w.length >= 4) {
        patterns.push(`\\b(?:${escapeRegExp(w)}|${escapeRegExp(stem)}(?:e|es|ed|ing|ly|s)?)\\b`);
      } else {
        patterns.push(`\\b${escapeRegExp(w)}\\b`);
      }
    } else {
      // Exact multi-word phrase, plus tolerant first-word verb conjugation for common idioms
      patterns.push(`\\b${words.map(escapeRegExp).join('\\s+')}\\b`);
      const first = words[0].toLowerCase();
      const irregularMap: Record<string, string[]> = {
        break: ['broke', 'broken', 'breaking', 'breaks'],
        hit: ['hitting', 'hits'],
        bite: ['bit', 'bitten', 'biting', 'bites'],
        burn: ['burnt', 'burned', 'burning', 'burns'],
        cut: ['cutting', 'cuts'],
        take: ['took', 'taken', 'taking', 'takes'],
        make: ['made', 'making', 'makes'],
        keep: ['kept', 'keeping', 'keeps'],
        get: ['got', 'gotten', 'getting', 'gets'],
        go: ['went', 'gone', 'going', 'goes'],
        put: ['putting', 'puts'],
        give: ['gave', 'given', 'giving', 'gives'],
        come: ['came', 'coming', 'comes'],
        speak: ['spoke', 'spoken', 'speaking', 'speaks'],
        run: ['ran', 'running', 'runs'],
        bring: ['brought', 'bringing', 'brings'],
        find: ['found', 'finding', 'finds'],
        hold: ['held', 'holding', 'holds'],
        turn: ['turned', 'turning', 'turns'],
      };
      const variants = irregularMap[first];
      if (variants) {
        const rest = words.slice(1).map(escapeRegExp).join('\\s+');
        patterns.push(`\\b(?:${variants.join('|')})\\s+${rest}\\b`);
      }
    }
  }

  return new RegExp(`(${patterns.join('|')})`, 'gi');
}

/**
 * Splits text into plain and highlighted tokens for Canvas rendering.
 */
export function tokenizeWithHighlights(
  text: string,
  highlightPhrases: string[]
): HighlightToken[] {
  if (!text) return [];
  const regex = buildHighlightRegex(highlightPhrases);
  if (!regex) {
    return [{ text, highlighted: false }];
  }

  const tokens: HighlightToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        text: text.slice(lastIndex, match.index),
        highlighted: false,
      });
    }
    tokens.push({
      text: match[0],
      highlighted: true,
    });
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) {
      regex.lastIndex++;
    }
  }

  if (lastIndex < text.length) {
    tokens.push({
      text: text.slice(lastIndex),
      highlighted: false,
    });
  }

  return tokens;
}

/**
 * Wraps highlighted text onto lines while preserving highlight flags per word/span
 * and never splitting inside a word.
 */
export function wrapHighlightedLines(
  text: string,
  highlightPhrases: string[],
  maxWidth: number,
  measurePlain: MeasureTextFn,
  measureHighlight: MeasureTextFn = measurePlain
): WrappedHighlightLine[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const rawTokens = tokenizeWithHighlights(cleaned, highlightPhrases);

  // Break tokens into atomic word + space chunks while preserving highlight state
  interface WordAtom {
    text: string;
    highlighted: boolean;
    isSpace: boolean;
    width: number;
  }

  const atoms: WordAtom[] = [];
  for (const tok of rawTokens) {
    const parts = tok.text.split(/(\s+)/).filter((p) => p.length > 0);
    for (const part of parts) {
      const isSpace = /^\s+$/.test(part);
      const normalized = isSpace ? ' ' : part;
      const width = tok.highlighted
        ? measureHighlight(normalized)
        : measurePlain(normalized);
      atoms.push({
        text: normalized,
        highlighted: tok.highlighted,
        isSpace,
        width,
      });
    }
  }

  // Group non-space adjacent atoms (e.g., highlighted word + trailing comma/period)
  // so punctuation never wraps orphaned onto a new line.
  const units: WordAtom[][] = [];
  let currentUnit: WordAtom[] = [];

  for (const atom of atoms) {
    if (atom.isSpace) {
      if (currentUnit.length > 0) {
        units.push(currentUnit);
        currentUnit = [];
      }
    } else {
      currentUnit.push(atom);
    }
  }
  if (currentUnit.length > 0) {
    units.push(currentUnit);
  }

  const spaceWidth = measurePlain(' ');
  const lines: WrappedHighlightLine[] = [];
  let lineTokens: HighlightToken[] = [];
  let lineWidth = 0;

  const pushLine = () => {
    if (lineTokens.length === 0) return;
    // Merge adjacent tokens with identical highlight state
    const merged: HighlightToken[] = [];
    for (const t of lineTokens) {
      const prev = merged[merged.length - 1];
      if (prev && prev.highlighted === t.highlighted) {
        prev.text += t.text;
      } else {
        merged.push({ ...t });
      }
    }
    const textJoined = merged.map((t) => t.text).join('');
    lines.push({
      tokens: merged,
      text: textJoined,
      width: lineWidth,
    });
    lineTokens = [];
    lineWidth = 0;
  };

  for (const unit of units) {
    const unitWidth = unit.reduce((sum, a) => sum + a.width, 0);
    const needsSpace = lineTokens.length > 0;
    const projectedWidth = lineWidth + (needsSpace ? spaceWidth : 0) + unitWidth;

    if (needsSpace && projectedWidth > maxWidth) {
      pushLine();
    }

    if (lineTokens.length > 0) {
      // Check if previous and next are both highlighted (multi-word highlighted phrase)
      const prevHighlighted = lineTokens[lineTokens.length - 1].highlighted;
      const nextHighlighted = unit[0].highlighted;
      lineTokens.push({
        text: ' ',
        highlighted: prevHighlighted && nextHighlighted,
      });
      lineWidth += spaceWidth;
    }

    for (const a of unit) {
      lineTokens.push({ text: a.text, highlighted: a.highlighted });
      lineWidth += a.width;
    }
  }

  pushLine();
  return lines;
}

/**
 * Selects one focal phrase to highlight in the Scene 01 hook.
 */
export function extractHookHighlightPhrase(
  hookText: string,
  type: ContentType
): string[] {
  const lower = hookText.toLowerCase();
  const curated = [
    'more articulate',
    'natural way',
    'band 8',
    'band 9',
    'more fluent',
    'more persuasive',
    'ielts speaking',
    'ielts writing',
    'stand out',
    'sound natural',
    'sound smarter',
    'express yourself',
  ];
  for (const phrase of curated) {
    if (lower.includes(phrase)) {
      return [phrase];
    }
  }
  if (lower.includes('ielts')) {
    return ['IELTS'];
  }
  const words = hookText
    .replace(/[?.!,]/g, '')
    .split(/\s+/)
    .filter((w) => w.length >= 5);
  if (words.length >= 2) {
    return [words[Math.floor(words.length / 2)]];
  }
  return type === 'vocabulary' ? ['vocabulary'] : ['expression'];
}

/**
 * Extracts 1–2 salient phrases from a meaning definition for subtle editorial emphasis.
 */
export function extractKeyMeaningPhrases(meaning: string): string[] {
  const stopWords = new Set([
    'a', 'an', 'the', 'to', 'of', 'in', 'on', 'or', 'and', 'for', 'with',
    'that', 'this', 'which', 'who', 'is', 'are', 'be', 'being', 'used',
    'when', 'something', 'someone', 'make', 'making', 'very', 'more', 'most',
    'into', 'from', 'about', 'through', 'during', 'between', 'people', 'way',
  ]);
  const words = meaning
    .replace(/[.,;:!?()"']/g, '')
    .split(/\s+/)
    .filter((w) => w.length >= 6 && !stopWords.has(w.toLowerCase()));

  if (words.length === 0) return [];
  if (words.length === 1) return [words[0]];
  // Pick first and second distinct salient words
  const first = words[0];
  const second = words.find((w) => w.toLowerCase() !== first.toLowerCase());
  return second ? [first, second] : [first];
}

/**
 * Builds a clean, descriptive download filename like IELTS_Eloquent_Vocabulary.webm
 */
export function buildExportFilename(
  content: LexiContentState,
  extension: 'webm' | 'mp4' = 'webm'
): string {
  const rawTerm =
    content.type === 'vocabulary'
      ? content.vocabulary.word
      : content.idiom.idiom;
  const cleaned = rawTerm
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('_');

  const safeTerm = cleaned || 'Lesson';
  const typeLabel = content.type === 'vocabulary' ? 'Vocabulary' : 'Idiom';
  return `IELTS_${safeTerm}_${typeLabel}.${extension}`;
}
