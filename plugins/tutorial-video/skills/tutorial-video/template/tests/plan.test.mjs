// node --test tests/ — the plan's rules on a synthetic capture, no app needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPlan, cameraAt, outputAt, readingTime, RULES, sourceAt, toChapters, toSrt, viewOf } from '../src/plan.js';

const brand = { layout: { inset: 0.035, captionBand: 260 }, camera: { zoom: 1.8, duration: 0.9 }, timing: { intro: 2, chapterCard: 1, outro: 2 } };
const storyboard = {
  title: 'T',
  lang: 'en',
  intro: { title: 'Intro', subtitle: 'Sub' },
  outro: { title: 'Done' },
  chapters: [
    { id: 'a', title: 'First', steps: [{ id: 's1', caption: 'Choose **Save** now.' }, { id: 's2', caption: 'A much longer caption that needs many more seconds to read than the action takes.' }] },
    { id: 'b', title: 'Second', steps: [{ id: 's3', caption: 'Tiny target.' }] },
  ],
  translations: { pl: { s1: 'Wybierz **Save**.', 'chapter:a': 'Pierwszy' } },
};
const box = (x, y, width, height) => ({ x, y, width, height });
const timeline = {
  app: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 },
  video: { file: 'capture/screen.mp4', width: 3840, height: 2160, fps: 60, duration: 12 },
  frames: [0, 1, 2],
  cuts: [[3.3, 5]],
  steps: [
    { id: 's1', start: 0, end: 3.1, target: box(1700, 40, 80, 30), actions: [{ type: 'click', start: 0.4, end: 3.05, t: 3.05, at: [1740, 55], box: box(1700, 40, 80, 30), label: 'Save' }], shortcuts: [], cursor: [[0, 900, 500], [3, 1740, 55]] },
    { id: 's2', start: 6, end: 7, target: box(200, 300, 600, 200), actions: [], shortcuts: [], cursor: [] },
    { id: 's3', start: 8, end: 10, target: box(900, 500, 10, 10), actions: [{ type: 'type', start: 8.5, end: 9, box: box(900, 500, 10, 10), keys: [8.5, 8.6, 8.7], label: '' }], shortcuts: [{ t: 9.5, keys: ['ControlOrMeta', 'A'] }], cursor: [] },
  ],
};
const plan = buildPlan({ storyboard, timeline, brand });
const fps = RULES.fps;

test('reading time is one second plus one per three words, bold marks ignored', () => {
  assert.equal(readingTime('Choose **Save** now.'), 2);
  assert.equal(readingTime(''), 0);
});

test('every caption stays on screen for its reading time', () => {
  for (const c of plan.captions) assert.ok((c.to - c.from) / fps >= readingTime(c.text) - 1e-9, c.text);
});

test('a cut removes its source time from the video', () => {
  const s1 = plan.steps.find((s) => s.id === 's1');
  // s1 plays 0 → 6 minus the 3.3 → 5 cut: 4.3 s at most, plus holds.
  assert.ok(s1.natural > 4.29 && s1.natural < 4.31);
  assert.equal(outputAt(plan, 4), outputAt(plan, 5));
});

test('the camera holds at least 0.6 s after a click before moving', () => {
  const moves = plan.cameraKeys.filter((k) => !k.snap);
  for (const c of plan.clicks) {
    const next = moves.find((k) => k.f > c.f);
    if (next) assert.ok((next.f - c.f) / fps >= RULES.holdAfterClick, `${(next.f - c.f) / fps}`);
  }
});

test('zoom stays within 1 and 2, even for a tiny target', () => {
  for (let f = 0; f < plan.durationInFrames; f += 3) {
    const z = cameraAt(plan, f).z;
    assert.ok(z >= RULES.zoomMin && z <= RULES.zoomMax, `frame ${f}: ${z}`);
  }
  assert.equal(plan.steps.find((s) => s.id === 's3').cam.z, 1.8);
});

test('a close-up never shows past the captured screen', () => {
  const { geo } = plan;
  for (let f = 0; f < plan.durationInFrames; f += 3) {
    const v = viewOf(cameraAt(plan, f));
    if (v.w <= geo.sw) assert.ok(v.x >= geo.ox - 0.01 && v.x + v.w <= geo.ox + geo.sw + 0.01, `frame ${f}`);
  }
});

test('freezes show one source frame; plays advance one frame per frame', () => {
  const play = plan.pieces.find((p) => !p.freeze);
  assert.equal(sourceAt(plan, play.from + 30) - sourceAt(plan, play.from), 30 / fps);
  const hold = plan.pieces.find((p) => p.kind === 'hold');
  assert.equal(sourceAt(plan, hold.from), sourceAt(plan, hold.from + hold.duration - 1));
});

test('a translation changes the text only', () => {
  const pl = buildPlan({ storyboard, timeline, brand, lang: 'pl' });
  assert.equal(pl.captions[0].text, 'Wybierz **Save**.');
  assert.equal(pl.chapters[0].title, 'Pierwszy');
  assert.equal(pl.steps.length, plan.steps.length);
  assert.deepEqual(pl.steps.map((s) => s.cam), plan.steps.map((s) => s.cam));
});

test('the .srt marks UI labels in bold and the chapter list starts with chapter 1 at 0:00', () => {
  assert.match(toSrt(plan), /^1\n00:00:0\d,\d{3} --> 00:00:\d\d,\d{3}\nChoose <b>Save<\/b> now\.\n/);
  assert.match(toChapters(plan), /^0:00 First\n/);
});

test('brand fonts by path are served from a linked folder, one per source folder', async () => {
  const { fontDirs, fontUrls } = await import('../src/plan.js');
  const b = { font: { files: [{ url: 'fonts/a.woff2' }, { path: '/x/fonts/R.woff2' }, { path: '/x/fonts/B.woff2' }, { path: '../y/I.woff2' }] } };
  assert.deepEqual(fontDirs(b), ['/x/fonts', '../y']);
  assert.deepEqual(fontUrls(b), ['fonts/a.woff2', 'fonts/external/0/R.woff2', 'fonts/external/0/B.woff2', 'fonts/external/1/I.woff2']);
});
