import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNarrationScripts,
  buildTimeline,
  formatDuration,
  getFrameAtTime,
  segmentProgress,
} from './timeline';
import {
  DEFAULT_CONTENT_STATE,
  isContentValid,
  validateContent,
} from '../types/content';

test('buildTimeline creates 5 contiguous scenes totaling 20-35 seconds at 1080x1920 @ 30fps', () => {
  const timeline = buildTimeline(DEFAULT_CONTENT_STATE);
  assert.equal(timeline.scenes.length, 5);
  assert.equal(timeline.width, 1080);
  assert.equal(timeline.height, 1920);
  assert.equal(timeline.fps, 30);
  assert.ok(
    timeline.totalDurationSec >= 20 && timeline.totalDurationSec <= 35,
    `Expected total duration 20-35s, got ${timeline.totalDurationSec}`
  );

  // Verify contiguous non-overlapping start/end timestamps
  for (let i = 0; i < timeline.scenes.length; i++) {
    const s = timeline.scenes[i];
    assert.equal(s.numberLabel, `0${i + 1}`);
    if (i === 0) {
      assert.equal(s.startSec, 0);
    } else {
      assert.equal(s.startSec, timeline.scenes[i - 1].endSec);
    }
    assert.ok(s.durationSec > 0);
  }
  assert.equal(timeline.scenes[4].endSec, timeline.totalDurationSec);
});

test('buildTimeline expands scenes when per-scene narration audio is longer', () => {
  const timeline = buildTimeline(DEFAULT_CONTENT_STATE, {
    sceneAudioDurationsSec: {
      meaning: 6.5,
      example: 7.4,
    },
  });
  const meaning = timeline.scenes.find((s) => s.id === 'meaning')!;
  const example = timeline.scenes.find((s) => s.id === 'example')!;
  assert.ok(meaning.durationSec >= 7.3);
  assert.ok(example.durationSec >= 8.2);
});

test('getFrameAtTime maps timestamps cleanly across all 5 scenes', () => {
  const timeline = buildTimeline(DEFAULT_CONTENT_STATE);
  const startFrame = getFrameAtTime(timeline, 0);
  assert.equal(startFrame.scene.index, 0);
  assert.equal(startFrame.localProgress, 0);

  const midScene3 = timeline.scenes[2].startSec + timeline.scenes[2].durationSec / 2;
  const f3 = getFrameAtTime(timeline, midScene3);
  assert.equal(f3.scene.id, 'meaning');
  assert.ok(f3.localProgress > 0.45 && f3.localProgress < 0.55);

  const endFrame = getFrameAtTime(timeline, timeline.totalDurationSec + 5);
  assert.equal(endFrame.scene.index, 4);
  assert.equal(endFrame.globalProgress, 1);
});

test('buildNarrationScripts reflects vocabulary and idiom content faithfully', () => {
  const vocabScripts = buildNarrationScripts(DEFAULT_CONTENT_STATE);
  assert.ok(vocabScripts.term.includes('Eloquent'));
  assert.ok(vocabScripts.takeaway.includes('Expand your English.'));

  const idiomScripts = buildNarrationScripts({
    ...DEFAULT_CONTENT_STATE,
    type: 'idiom',
  });
  assert.ok(idiomScripts.term.includes('Break the ice'));
  assert.ok(idiomScripts.takeaway.includes('Social interactions'));
});

test('validateContent requires term, meaning, and example for both modes', () => {
  assert.equal(isContentValid(validateContent(DEFAULT_CONTENT_STATE)), true);

  const emptyVocabErrors = validateContent({
    ...DEFAULT_CONTENT_STATE,
    type: 'vocabulary',
    vocabulary: {
      ...DEFAULT_CONTENT_STATE.vocabulary,
      word: '   ',
      meaning: '',
      example: '',
    },
  });
  assert.ok(emptyVocabErrors.term);
  assert.ok(emptyVocabErrors.meaning);
  assert.ok(emptyVocabErrors.example);
  assert.equal(isContentValid(emptyVocabErrors), false);

  const emptyIdiomErrors = validateContent({
    ...DEFAULT_CONTENT_STATE,
    type: 'idiom',
    idiom: {
      ...DEFAULT_CONTENT_STATE.idiom,
      idiom: '',
      meaning: 'Valid meaning',
      example: 'Valid example',
    },
  });
  assert.ok(emptyIdiomErrors.term);
  assert.equal(emptyIdiomErrors.meaning, undefined);
  assert.equal(emptyIdiomErrors.example, undefined);
});

test('segmentProgress and formatDuration work accurately', () => {
  assert.equal(segmentProgress(0.2, 0.5, 0.5), 0);
  assert.equal(segmentProgress(1.5, 0.5, 0.5), 1);
  assert.ok(segmentProgress(0.75, 0.5, 0.5) > 0.5); // easeOutCubic is above linear at 0.5
  assert.equal(formatDuration(26.4), '26.4s');
  assert.equal(formatDuration(65), '1:05');
});
