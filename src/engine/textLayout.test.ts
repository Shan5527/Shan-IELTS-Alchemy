import test from 'node:test';
import assert from 'node:assert/strict';
import {
  balanceHeadlineLines,
  buildExportFilename,
  extractHookHighlightPhrase,
  extractKeyMeaningPhrases,
  fitFontSize,
  tokenizeWithHighlights,
  wrapHighlightedLines,
  wrapTextLines,
} from './textLayout';
import { DEFAULT_CONTENT_STATE, DEFAULT_IDIOM, DEFAULT_VOCABULARY } from '../types/content';

const charMeasure = (text: string) => text.length * 10;

test('wrapTextLines wraps strictly on word boundaries without splitting words', () => {
  const lines = wrapTextLines(
    'She gave an eloquent response during the discussion.',
    160,
    charMeasure
  );
  assert.deepEqual(lines, [
    'She gave an',
    'eloquent',
    'response during',
    'the discussion.',
  ]);
  for (const line of lines) {
    assert.ok(!line.startsWith(' ') && !line.endsWith(' '));
  }
});

test('balanceHeadlineLines avoids unbalanced trailing single-word lines', () => {
  const lines = balanceHeadlineLines(
    'Break the ice quickly today',
    220,
    charMeasure
  );
  assert.equal(lines.length, 2);
  assert.ok(lines[0].split(' ').length >= 2);
  assert.ok(lines[1].split(' ').length >= 2);
});

test('fitFontSize scales down long vocabulary words so they never exceed maxWidth', () => {
  const { fontSize, lines } = fitFontSize(
    'Incomprehensibility',
    200,
    1,
    120,
    24,
    (size, sample) => sample.length * size * 0.55
  );
  assert.ok(fontSize < 40);
  assert.equal(lines.length, 1);
  assert.ok('Incomprehensibility'.length * fontSize * 0.55 <= 200);
});

test('tokenizeWithHighlights matches target word case-insensitively and inflected forms', () => {
  const tokens = tokenizeWithHighlights(
    'She spoke eloquently during the debate.',
    ['Eloquent']
  );
  const highlighted = tokens.filter((t) => t.highlighted).map((t) => t.text);
  assert.deepEqual(highlighted, ['eloquently']);
});

test('tokenizeWithHighlights matches irregular idiom conjugations', () => {
  const tokens = tokenizeWithHighlights(
    'The host told a story and broke the ice immediately.',
    ['Break the ice']
  );
  const highlighted = tokens.filter((t) => t.highlighted).map((t) => t.text);
  assert.deepEqual(highlighted, ['broke the ice']);
});

test('wrapHighlightedLines preserves target idiom highlight across wrapped lines', () => {
  const lines = wrapHighlightedLines(
    'The teacher told a joke to break the ice on the first day.',
    ['Break the ice'],
    220,
    charMeasure,
    charMeasure
  );
  const allHighlightedText = lines
    .flatMap((l) => l.tokens)
    .filter((t) => t.highlighted)
    .map((t) => t.text)
    .join(' ');
  assert.ok(allHighlightedText.toLowerCase().includes('break'));
  assert.ok(allHighlightedText.toLowerCase().includes('ice'));
});

test('extractHookHighlightPhrase identifies curated focal phrases', () => {
  assert.deepEqual(
    extractHookHighlightPhrase('Want to sound more articulate in IELTS?', 'vocabulary'),
    ['more articulate']
  );
  assert.deepEqual(
    extractHookHighlightPhrase('Looking for a natural way to start a conversation?', 'idiom'),
    ['natural way']
  );
});

test('extractKeyMeaningPhrases returns up to 2 salient words', () => {
  const phrases = extractKeyMeaningPhrases('Fluent or persuasive in speaking or writing.');
  assert.ok(phrases.length >= 1 && phrases.length <= 2);
  assert.ok(phrases.includes('Fluent') || phrases.includes('persuasive'));
});

test('buildExportFilename generates descriptive IELTS filenames for vocabulary and idiom', () => {
  const vocabName = buildExportFilename({
    ...DEFAULT_CONTENT_STATE,
    type: 'vocabulary',
    vocabulary: { ...DEFAULT_VOCABULARY, word: 'Eloquent' },
  });
  assert.equal(vocabName, 'IELTS_Eloquent_Vocabulary.webm');

  const idiomName = buildExportFilename({
    ...DEFAULT_CONTENT_STATE,
    type: 'idiom',
    idiom: { ...DEFAULT_IDIOM, idiom: 'Break the ice!' },
  });
  assert.equal(idiomName, 'IELTS_Break_The_Ice_Idiom.webm');
});
