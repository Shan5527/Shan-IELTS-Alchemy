import test from 'node:test';
import assert from 'node:assert/strict';
import { generateHookAlternatives, HOOK_STYLES } from './hookGenerator';
import { DEFAULT_SERIES_DATA, WEEKDAY_ORDER } from '../weekdaySeries/seriesRegistry';

test('HOOK_STYLES includes all 9 required hook styles', () => {
  assert.equal(HOOK_STYLES.length, 9);
  const ids = HOOK_STYLES.map((s) => s.id);
  for (const required of [
    'curiosity',
    'unexpected',
    'relatable',
    'challenge',
    'humour',
    'common-mistake',
    'direct-question',
    'before-after',
    'controversial',
  ]) {
    assert.ok(ids.includes(required as never), `Missing hook style ${required}`);
  }
});

test('generateHookAlternatives produces context-aware multi-option hooks for every weekday', () => {
  for (const day of WEEKDAY_ORDER) {
    const opts = generateHookAlternatives(day, DEFAULT_SERIES_DATA, 'curiosity', 0);
    assert.ok(opts.length >= 4);
    const uniqueTexts = new Set(opts.map((o) => o.text));
    assert.equal(uniqueTexts.size, opts.length);
  }
});

test('regenerating hooks rotates away from previously shown hook texts', () => {
  const first = generateHookAlternatives('monday', DEFAULT_SERIES_DATA, 'before-after', 0);
  const second = generateHookAlternatives(
    'monday',
    DEFAULT_SERIES_DATA,
    'before-after',
    1,
    first.map((o) => o.text)
  );
  assert.notEqual(first[0].text, second[0].text);
});
