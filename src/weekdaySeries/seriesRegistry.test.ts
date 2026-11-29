import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScenesForSeries,
  createInitialStudioProject,
  SERIES_REGISTRY,
  WEEKDAY_ORDER,
} from './seriesRegistry';
import { buildStudioTimeline, getStudioFrameAtTime } from '../sceneEditor/sceneTimeline';

test('WEEKDAY_ORDER exposes exactly Monday through Friday with distinct visual identities', () => {
  assert.deepEqual(WEEKDAY_ORDER, [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ]);
  const accents = new Set(WEEKDAY_ORDER.map((id) => SERIES_REGISTRY[id].palette.accent));
  assert.equal(accents.size, 5);
});

test('every weekday series builds tailored scenes and valid contiguous timelines', () => {
  for (const seriesId of WEEKDAY_ORDER) {
    const project = createInitialStudioProject(seriesId);
    assert.equal(project.seriesId, seriesId);
    assert.ok(project.scenes.length >= 5, `${seriesId} should have >= 5 structured scenes`);

    const tl = buildStudioTimeline(project.scenes);
    assert.equal(tl.width, 1080);
    assert.equal(tl.height, 1920);
    assert.equal(tl.fps, 30);
    assert.ok(tl.totalDurationSec >= 18 && tl.totalDurationSec <= 45);

    const mid = getStudioFrameAtTime(tl, tl.totalDurationSec / 2);
    assert.ok(mid.scene.numberLabel.length === 2);
  }
});

test('Friday Fluency scenes avoid claiming unverified exact IELTS band scores', () => {
  const project = createInitialStudioProject('friday');
  const combined = project.scenes
    .map((s) => `${s.kicker} ${s.headline} ${s.subtext} ${s.narrationText}`)
    .join(' ');
  assert.equal(/band\s+[56789](\.5)?/i.test(combined), false);
});

test('buildScenesForSeries reflects custom Monday ordinary->upgraded vocabulary immediately', () => {
  const project = createInitialStudioProject('monday');
  project.seriesData.monday.ordinaryWord = 'Very happy';
  project.seriesData.monday.upgradedWord = 'Ecstatic';
  const scenes = buildScenesForSeries(
    'monday',
    project.seriesData,
    'Custom Monday Hook',
    project.creative
  );
  assert.equal(scenes[0].headline, 'Custom Monday Hook');
  assert.ok(scenes.some((s) => s.headline.includes('Very happy')));
  assert.ok(scenes.some((s) => s.headline.includes('Ecstatic')));
});
