// node --test tests/ — the plan's rules on a synthetic capture, no app needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxToStage, buildPlan, cameraAt, CHECKLIST, ease, FORMATS, highlightAt, INTRO, phoneViewport, orientationProblems, outputAt, PACES, projectBox, readingTime, ringsAwayFromCursor, RULES, sourceAt, toChapters, toSrt, unknownKinds, viewOf } from '../src/plan.js';

const brand = { layout: { inset: 0.035, captionBand: 260 }, camera: { zoom: 1.8, duration: 0.9 }, timing: { intro: 2, chapterCard: 1, outro: 2 } };
const storyboard = {
  title: 'T',
  lang: 'en',
  intro: { title: 'Intro', subtitle: 'Sub' },
  outro: { title: 'Done' },
  chapters: [
    { id: 'a', title: 'First', steps: [{ id: 's1', caption: 'Choose **Save** now.', camera: 'target' }, { id: 's2', caption: 'A much longer caption that needs many more seconds to read than the action takes.', camera: 'target' }] },
    { id: 'b', title: 'Second', steps: [{ id: 's3', caption: 'Tiny target.', camera: 'target' }] },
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
const globalStoryboard = storyboard;
const fps = RULES.fps;

test('reading time follows the pace, bold marks ignored', () => {
  assert.equal(readingTime('Choose **Save** now.', PACES.brisk), 2);
  assert.ok(Math.abs(readingTime('Choose **Save** now.', PACES.relaxed) - (1.5 + 3 / 2.2)) < 1e-9);
  assert.equal(readingTime(''), 0);
});

test('the pace is relaxed unless the storyboard says otherwise; an unknown pace throws', () => {
  assert.equal(plan.pace.name, 'relaxed');
  assert.equal(plan.cameraDuration, 0.9); // the brand's camera.duration wins over the pace's
  assert.equal(buildPlan({ storyboard, timeline, brand: { ...brand, camera: { zoom: 1.8 } } }).cameraDuration, PACES.relaxed.camera);
  assert.throws(() => buildPlan({ storyboard: { ...storyboard, pace: 'fast' }, timeline, brand }), /Unknown pace "fast"/);
});

test('every caption stays on screen for its reading time', () => {
  for (const c of plan.captions) assert.ok((c.to - c.from) / fps >= readingTime(c.text, plan.pace) - 1e-9, c.text);
});

test('relaxed: a caption is read on a still frame before its step acts, and the ring shows during that time', () => {
  const s1 = plan.steps.find((s) => s.id === 's1');
  const lead = plan.pieces.find((p) => p.kind === 'lead' && p.step === 's1');
  assert.ok(s1.lead > 0 && lead.from === s1.from && lead.freeze);
  assert.ok(plan.captions[0].from <= s1.from);
  // The cursor sets off only after the lead: the source time at the lead's last frame is the step's start.
  assert.equal(sourceAt(plan, lead.from + lead.duration - 1), 0);
  assert.ok(s1.rings[0].from < lead.from + lead.duration);
  assert.equal(s1.rings[0].hit, plan.clicks[0].f);
  // A step whose caption repeats the one before, or that does not act, gets no lead.
  assert.equal(plan.steps.find((s) => s.id === 's2').lead, 0);
});

test('a ring on a result waits for the result, even after a read-first lead', () => {
  const r = box(300, 600, 200, 40);
  const tl = {
    ...timeline,
    cuts: [],
    steps: [
      { id: 's1', start: 0, end: 3, target: r, shortcuts: [{ t: 1, keys: ['ControlOrMeta', 's'] }], cursor: [], actions: [
        { type: 'press', start: 1, end: 1, t: 1, keys: 'ControlOrMeta+s', box: null, label: '' },
        { type: 'focus', ring: true, start: 1.6, end: null, box: r, label: 'Saved' },
      ] },
      { id: 's2', start: 3, end: 4, target: null, actions: [], shortcuts: [], cursor: [] },
      { id: 's3', start: 4, end: 5, target: null, actions: [], shortcuts: [], cursor: [] },
    ],
  };
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const s1 = p.steps.find((s) => s.id === 's1');
  assert.ok(s1.lead > 0);
  assert.equal(s1.rings[0].from, outputAt(p, 1.6));
});

// One acting step s1, then two idle steps, on a 12 s capture with no cuts unless given.
const oneStep = (actions, cuts = []) => ({
  ...timeline,
  cuts,
  steps: [
    { id: 's1', start: 0, end: 6, target: box(300, 600, 200, 40), shortcuts: [], cursor: [], actions },
    { id: 's2', start: 6, end: 7, target: null, actions: [], shortcuts: [], cursor: [] },
    { id: 's3', start: 7, end: 8, target: null, actions: [], shortcuts: [], cursor: [] },
  ],
});
const click = (start, t, b = box(300, 600, 200, 40)) => ({ type: 'click', start, end: t, t, at: [400, 620], box: b, label: 'Save' });

test('the ring shows during the lead only when the frozen frame shows the element there', () => {
  const ringFrom = (tl) => {
    const p = buildPlan({ storyboard, timeline: tl, brand });
    const s = p.steps.find((x) => x.id === 's1');
    return { lead: p.pieces.find((x) => x.kind === 'lead' && x.step === 's1'), from: s.rings[0].from };
  };
  const plain = ringFrom(oneStep([click(1, 2)]));
  assert.ok(plain.from < plain.lead.from + plain.lead.duration);
  // A scroll (cap.scroll, or the one that brings the element into view) moves the page first.
  const scrolled = ringFrom(oneStep([{ type: 'scroll', start: 0.5, end: 1 }, click(1, 2)]));
  assert.ok(scrolled.from >= scrolled.lead.from + scrolled.lead.duration);
  // So does a page load cut before the first action.
  const cut = ringFrom(oneStep([{ type: 'goto', start: 0.3, end: 0.6 }, click(2, 3)], [[0.5, 1.5]]));
  assert.ok(cut.from >= cut.lead.from + cut.lead.duration);
});

test('a scroll-only step gets a read-first lead', () => {
  const p = buildPlan({ storyboard, timeline: oneStep([{ type: 'scroll', start: 1, end: 2 }]), brand });
  assert.ok(p.steps.find((x) => x.id === 's1').lead > 0);
});

test('a hover then a click on one element pulse until the click', () => {
  const p = buildPlan({ storyboard, timeline: oneStep([{ type: 'hover', start: 0.5, end: 3.5, box: box(300, 600, 200, 40), label: '' }, click(3.5, 4)]), brand });
  const [ring] = p.steps.find((x) => x.id === 's1').rings;
  assert.equal(ring.hit, outputAt(p, 4));
});

test('a ringed result stays to the end of its step, for at least resultMin', () => {
  const p = buildPlan({ storyboard, timeline: oneStep([click(0.5, 1), { type: 'focus', ring: true, start: 5.5, end: null, box: box(300, 700, 100, 30), label: 'Saved' }]), brand });
  const s = p.steps.find((x) => x.id === 's1');
  const result = s.rings.at(-1);
  assert.equal(result.to, s.to);
  assert.ok((result.to - outputAt(p, 5.5)) / fps >= PACES.relaxed.resultMin - 1 / fps);
});

test('an orientation step acts on nothing: no read-first lead, held until its caption is read, its ring to its end', () => {
  const area = box(200, 200, 1200, 600);
  const p = buildPlan({ storyboard, timeline: oneStep([{ type: 'focus', ring: true, start: 0.3, end: null, box: area, label: '' }]), brand });
  const s = p.steps.find((x) => x.id === 's1');
  assert.equal(s.lead, 0);
  assert.ok((s.to - s.from) / fps >= readingTime(storyboard.chapters[0].steps[0].caption, PACES.relaxed) - 1 / fps);
  assert.equal(s.rings[0].to, s.to);
  assert.equal(s.rings[0].guide, true);
});

test('the read-first pause waits until the pointer has reached the element, and the step lasts as long', () => {
  const target = box(300, 600, 200, 40);
  const actions = [{ type: 'focus', ring: true, start: 0.3, end: null, box: target, label: '' }, click(1.5, 2, target)];
  // On the whole screen: a step that zooms holds its ring until the camera has arrived.
  const storyboard = structuredClone(globalStoryboard);
  delete storyboard.chapters[0].steps[0].camera;
  const before = buildPlan({ storyboard, timeline: oneStep(actions), brand });
  const tl = oneStep(actions);
  tl.steps[0].readAt = 1.2; // the pointer rested beside the element (cap.focus with a ring)
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const s = p.steps.find((x) => x.id === 's1');
  const pieces = p.pieces.filter((x) => x.step === 's1');
  assert.deepEqual(pieces.slice(0, 3).map((x) => x.kind), ['play', 'lead', 'play']);
  assert.equal(pieces[1].src, 1.2);
  assert.equal(s.leadFrom, pieces[1].from);
  // The ring starts as the pointer sets off, before the pause.
  assert.equal(s.rings[0].from, outputAt(p, 0.3));
  assert.ok(s.rings[0].from < s.leadFrom);
  // The pause moved, it did not grow: same length, same click time.
  const old = before.steps.find((x) => x.id === 's1');
  assert.equal(s.to - s.from, old.to - old.from);
  assert.equal(s.clicks[0].f, old.clicks[0].f);
  assert.equal(old.leadFrom, old.from);
  // A pointer move after the step's first action (to a ring on its result) is not where the pause goes.
  const late = oneStep([{ type: 'press', start: 0.5, end: 0.5, t: 0.5, keys: 'Enter', box: target, label: 'Enter' }, { type: 'focus', ring: true, start: 0.8, end: null, box: target, label: '' }]);
  late.steps[0].readAt = 1.4;
  const q = buildPlan({ storyboard, timeline: late, brand });
  assert.equal(q.pieces.find((x) => x.step === 's1').kind, 'lead');
});

test('the pointer guides the eye: a ring it never comes near is reported, unless the focus says rest: false', () => {
  const target = box(300, 600, 200, 40);
  const focus = (extra = {}) => ({ type: 'focus', ring: true, start: 0.3, end: null, box: target, label: '', ...extra });
  const withCursor = (actions, cursor) => {
    const tl = oneStep(actions);
    tl.steps[0].cursor = cursor;
    return buildPlan({ storyboard, timeline: tl, brand });
  };
  const far = [[0, 1500, 200], [5.9, 1500, 200]];
  const away = ringsAwayFromCursor(withCursor([focus()], far));
  assert.equal(away.length, 1);
  assert.ok(away[0].distance > RULES.cursorNear);
  // It sets off with the ring and rests 24 px right of the element.
  assert.deepEqual(ringsAwayFromCursor(withCursor([focus()], [[0.3, 1500, 200], [1.1, 524, 620], [5.9, 524, 620]])), []);
  // Left where it is on purpose: a notice across the screen.
  assert.deepEqual(ringsAwayFromCursor(withCursor([focus({ rest: false })], far)), []);
  // rest: false, then a click on the same element: the click brings the pointer, so the merged ring guides.
  const merged = withCursor([focus({ rest: false }), click(1, 2, target)], far);
  assert.equal(merged.steps[0].rings.length, 1);
  assert.equal(merged.steps[0].rings[0].guide, true);
});

test('a ring measured on words is compact', () => {
  const p = buildPlan({ storyboard, timeline: oneStep([{ type: 'focus', ring: true, start: 0.3, end: null, box: box(300, 600, 120, 26), label: 'today.', measured: true }, click(1.5, 2, box(900, 600, 80, 30))]), brand });
  assert.equal(p.steps[0].rings[0].compact, true);
  assert.equal(p.steps[0].rings[1].compact, false);
});

test('the caption stays at the bottom: a notice at the bottom of the screen is framed above it', () => {
  const notice = box(800, 1040, 90, 18);
  const tl = oneStep([{ type: 'press', start: 0.5, end: 0.5, t: 0.5, keys: 'ControlOrMeta+s', box: null, label: '' }, { type: 'focus', ring: true, start: 1, end: null, box: notice, label: 'Saved', rest: false }]);
  tl.steps[0].target = notice;
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const s = p.steps[0];
  assert.equal(s.captionPosition, 'bottom');
  assert.ok(p.captions.every((c) => c.position === 'bottom'));
  assert.equal(s.cam.low, true);
  const settled = s.from + Math.round(p.cameraDuration * fps);
  const seen = projectBox(cameraAt(p, settled), boxToStage(p.geo, notice));
  assert.ok(seen.y >= 0 && seen.y + seen.height <= RULES.height - brand.layout.captionBand, 'the notice is above the caption band');
  // A target the usual framing shows clear of the caption keeps it.
  assert.ok(!plan.steps.some((x) => x.cam.low));
});

test('a spotlight run ends at a loading cut, so the new page gets its own entrance', () => {
  const tl = oneStep([click(1, 2), { type: 'focus', ring: true, start: 5.3, end: null, box: box(300, 700, 100, 30), label: 'Saved' }], [[2.25, 5]]);
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const s1 = p.highlights.filter((r) => r.rings.some((x) => p.steps[0].rings.includes(x)));
  assert.equal(s1.length, 2);
  assert.equal(highlightAt(p, outputAt(p, 5) + 3), null);
});

test('an unknown or inherited pace name throws', () => {
  for (const pace of ['constructor', 'toString', 7]) assert.throws(() => buildPlan({ storyboard: { ...storyboard, pace }, timeline, brand }), /Unknown pace/);
});

test('brisk: no read-first lead, and the shorter hold after a click', () => {
  const brisk = buildPlan({ storyboard: { ...storyboard, pace: 'brisk' }, timeline, brand });
  assert.ok(!brisk.pieces.some((p) => p.kind === 'lead'));
  assert.ok(brisk.durationInFrames < plan.durationInFrames);
  for (const c of brisk.captions) assert.ok((c.to - c.from) / fps >= readingTime(c.text, PACES.brisk) - 1e-9, c.text);
});

test('the spotlight glides from one element to the next within a run, and leaves between runs', () => {
  const a = box(100, 100, 200, 40);
  const b = box(100, 300, 400, 60);
  const tl = {
    ...timeline,
    cuts: [],
    steps: [
      {
        id: 's1', start: 0, end: 4, target: a, shortcuts: [], cursor: [],
        actions: [
          { type: 'click', start: 0.5, end: 1, t: 1, at: [200, 120], box: a, label: 'Save' },
          { type: 'type', start: 2, end: 3, box: b, keys: [2, 2.1], label: '' },
        ],
      },
      { id: 's2', start: 4, end: 5, target: null, actions: [], shortcuts: [], cursor: [] },
      { id: 's3', start: 5, end: 12, target: b, shortcuts: [], cursor: [], actions: [{ type: 'focus', ring: true, start: 10, end: 11, box: b, label: '' }] },
    ],
  };
  const p = buildPlan({ storyboard, timeline: tl, brand });
  assert.equal(p.highlights.length, 2);
  const [run] = p.highlights;
  assert.equal(run.rings.length, 2);
  assert.deepEqual(highlightAt(p, run.rings[0].from).box, a);
  const mid = highlightAt(p, run.rings[1].from + 6).box;
  assert.ok(mid.y > a.y && mid.y < b.y, `${mid.y}`);
  assert.deepEqual(highlightAt(p, run.rings[1].from + fps).box, b);
  assert.equal(highlightAt(p, run.to), null);
  assert.equal(p.highlights[1].rings[0].hit, null); // a focus ring points at a result: no action to wait for
});

test('a cut removes its source time from the video', () => {
  const s1 = plan.steps.find((s) => s.id === 's1');
  // s1 plays 0 → 6 minus the 3.3 → 5 cut: 4.3 s at most, plus holds.
  assert.ok(s1.natural > 4.29 && s1.natural < 4.31);
  assert.equal(outputAt(plan, 4), outputAt(plan, 5));
});

test("the camera holds the pace's time after a click before moving, except to pull back as the view changes", () => {
  const moves = plan.cameraKeys.filter((k) => !k.snap);
  for (const c of plan.clicks) {
    const next = moves.find((k) => k.f > c.f && !k.nav);
    if (next) assert.ok((next.f - c.f) / fps >= plan.pace.holdAfterClick, `${(next.f - c.f) / fps}`);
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

test("a step's label goes on its last ring, translated; the outro's items reach its card", () => {
  const sb = {
    ...storyboard,
    outro: { title: 'Done', items: ['One', 'Two'] },
    chapters: storyboard.chapters.map((c) => ({ ...c, steps: c.steps.map((s) => (s.id === 's1' ? { ...s, label: 'Toolbar › Save' } : s)) })),
    translations: { pl: { 'label:s1': 'Pasek › Zapisz', 'outro.items': ['Jeden'] } },
  };
  const p = buildPlan({ storyboard: sb, timeline, brand });
  assert.equal(p.steps.find((s) => s.id === 's1').rings.at(-1).label, 'Toolbar › Save');
  assert.equal(p.steps.find((s) => s.id === 's3').rings.at(-1).label, undefined);
  assert.deepEqual(p.cards.at(-1).items, ['One', 'Two']);
  const pl = buildPlan({ storyboard: sb, timeline, brand, lang: 'pl' });
  assert.equal(pl.steps.find((s) => s.id === 's1').rings.at(-1).label, 'Pasek › Zapisz');
  assert.deepEqual(pl.cards.at(-1).items, ['Jeden']);
});

test("a step's label goes on its result ring, not on the action before it; a ringless step's label is dropped", () => {
  const field = box(300, 600, 200, 40);
  const shown = box(900, 200, 400, 60);
  const tl = {
    ...timeline,
    cuts: [],
    steps: [
      { id: 's1', start: 0, end: 4, target: field, shortcuts: [], cursor: [], actions: [
        { type: 'click', start: 0.4, end: 1, t: 1, at: [400, 620], box: field, label: 'Go' },
        { type: 'focus', ring: true, start: 2, end: null, box: shown, label: 'Shown' },
      ] },
      { id: 's2', start: 4, end: 5, target: null, actions: [], shortcuts: [], cursor: [] },
      { id: 's3', start: 5, end: 6, target: null, actions: [], shortcuts: [], cursor: [] },
    ],
  };
  const sb = { ...storyboard, chapters: storyboard.chapters.map((c) => ({ ...c, steps: c.steps.map((s) => ({ ...s, label: `From ${s.id}` })) })) };
  const p = buildPlan({ storyboard: sb, timeline: tl, brand });
  const [click, result] = p.steps.find((s) => s.id === 's1').rings;
  assert.deepEqual([click.box, result.box], [field, shown]);
  assert.equal(click.label, undefined);
  assert.equal(result.label, 'From s1');
  assert.deepEqual(p.steps.find((s) => s.id === 's2').rings, []);
});

test("the outro lasts long enough to tick every checklist item and read it; without items it keeps the brand's time", () => {
  const items = ['Save the page', 'Check the banner', 'Publish', 'Tell the team', 'Check the form', 'Test a registration', 'Close the record', 'Log out'];
  const outroSeconds = (p) => (p.cards.at(-1).to - p.cards.at(-1).from) / fps;
  assert.equal(outroSeconds(plan), brand.timing.outro);
  const p = buildPlan({ storyboard: { ...storyboard, outro: { title: 'Done', items } }, timeline, brand });
  const lastTicked = CHECKLIST.first + (items.length - 1) * CHECKLIST.step + CHECKLIST.tick;
  assert.ok(outroSeconds(p) >= lastTicked + 1);
  assert.ok(outroSeconds(p) >= CHECKLIST.first + readingTime(['Done', ...items].join(' '), p.pace) - 1 / fps);
});

const withKind = (kind, camera) => ({ ...storyboard, chapters: storyboard.chapters.map((c) => ({ ...c, steps: c.steps.map((x) => (x.id === 's1' ? { ...x, kind, ...(camera ? { camera } : {}) } : x)) })) });
const inFrame = (b) => b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= RULES.width + 0.5 && b.y + b.height <= RULES.height + 0.5;

test('a target too tall to clear the caption keeps the usual framing: never cropped, never panned', () => {
  const list = box(0, 100, 1920, 960);
  const tl = oneStep([{ type: 'focus', ring: true, start: 0.3, end: null, box: list, label: '' }]);
  tl.steps[0].target = list;
  const p = buildPlan({ storyboard: withKind('orientation'), timeline: tl, brand });
  const s = p.steps[0];
  assert.equal(s.cam.low, undefined);
  assert.equal(s.cam.cy, RULES.height / 2);
  assert.ok(inFrame(projectBox(s.cam, boxToStage(p.geo, list))));
});

test('a wide shot of a notice at the bottom of the screen pans up just enough to show it above the caption', () => {
  const notice = box(800, 1040, 90, 18);
  const tl = oneStep([{ type: 'focus', ring: true, start: 0.3, end: null, box: notice, label: '' }]);
  tl.steps[0].target = notice;
  const p = buildPlan({ storyboard: withKind('orientation', 'wide'), timeline: tl, brand });
  const s = p.steps[0];
  assert.equal(s.cam.z, 1);
  assert.equal(s.cam.low, true);
  const seen = projectBox(s.cam, boxToStage(p.geo, notice));
  const band = RULES.height - brand.layout.captionBand;
  assert.ok(seen.y + seen.height <= band, 'above the caption band');
  assert.ok(seen.y + seen.height > band - 100, 'no further than needed');
});

test('an orientation step gets no read-first pause, even when focus scrolled its element into view; check flags only what it does', () => {
  const area = box(200, 200, 1200, 600);
  const focus = { type: 'focus', ring: true, start: 0.5, end: null, box: area, label: '' };
  const autoScroll = { type: 'scroll', auto: true, start: 0.3, end: 0.5 };
  const sb = withKind('orientation');
  const p = buildPlan({ storyboard: sb, timeline: oneStep([autoScroll, focus]), brand });
  assert.equal(p.steps[0].lead, 0);
  // The same capture as an action step does get its pause.
  assert.ok(buildPlan({ storyboard, timeline: oneStep([autoScroll, focus]), brand }).steps[0].lead > 0);
  assert.deepEqual(orientationProblems(sb, oneStep([autoScroll, focus])), []);
  assert.match(orientationProblems(sb, oneStep([focus, click(1, 2)])).join(), /acts \(click\)/);
  assert.match(orientationProblems(sb, oneStep([{ type: 'scroll', start: 0.3, end: 0.5 }, focus])).join(), /acts \(scroll\)/);
  assert.match(orientationProblems(sb, oneStep([{ ...focus, ring: false }])).join(), /rings nothing/);
  assert.deepEqual(unknownKinds(sb), []);
  assert.match(unknownKinds(withKind('tour')).join(), /unknown kind "tour"/);
});

test('a hover-first step holds its pause once the pointer has reached the element', () => {
  const menu = box(300, 600, 200, 40);
  const tl = oneStep([{ type: 'hover', start: 0.3, end: 2, t: 1, box: menu, label: 'Insert' }]);
  tl.steps[0].readAt = 1;
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const lead = p.pieces.find((x) => x.kind === 'lead' && x.step === 's1');
  assert.equal(lead.src, 1);
});

test('a pause held beside a ringed element keeps the spotlight there; the next ring starts as the pointer sets off', () => {
  const details = box(300, 300, 400, 200);
  const ok = box(1500, 900, 120, 40);
  const tl = oneStep([{ type: 'focus', ring: true, start: 0.3, end: null, box: details, label: '' }, click(1.4, 2.2, ok)]);
  tl.steps[0].readAt = 1;
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const s = p.steps[0];
  assert.ok(s.lead > 0 && s.leadFrom > s.from);
  for (let f = s.leadFrom; f < s.leadFrom + Math.round(s.lead * fps); f++) assert.deepEqual(highlightAt(p, f).ring.box, details, `frame ${f}`);
  assert.equal(s.rings[1].from, outputAt(p, 1.4));
});

test('a pause inside a loading cut at the step start never freezes a cut frame', () => {
  const tl = oneStep([click(1, 2)], [[0, 0.7]]);
  tl.steps[0].readAt = 0.4;
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const lead = p.pieces.find((x) => x.kind === 'lead' && x.step === 's1');
  assert.ok(lead.src >= 0.7, `froze source ${lead.src}`);
});

test("the last step's result ring stays to the step's end, its hold included", () => {
  const last = box(300, 600, 200, 40);
  const tl = { ...timeline, cuts: [], steps: [
    { id: 's1', start: 0, end: 1, target: null, actions: [], shortcuts: [], cursor: [] },
    { id: 's2', start: 1, end: 2, target: null, actions: [], shortcuts: [], cursor: [] },
    { id: 's3', start: 2, end: 3, target: last, shortcuts: [], cursor: [], actions: [{ type: 'focus', ring: true, start: 2.2, end: null, box: last, label: '' }] },
  ] };
  const p = buildPlan({ storyboard, timeline: tl, brand });
  const s = p.steps.at(-1);
  assert.ok(s.hold > 0);
  assert.equal(s.rings[0].to, s.to);
});

test('the cursor check judges a ring only while the spotlight is on it', () => {
  const a = box(300, 300, 200, 40);
  const b = box(1400, 800, 200, 40);
  const tl = oneStep([{ type: 'focus', ring: true, start: 0.3, end: null, box: a, label: '' }, { type: 'focus', ring: true, start: 1.5, end: null, box: b, label: '' }]);
  // The pointer reaches b, then passes by a only after b's ring has taken over.
  tl.steps[0].cursor = [[0, 1500, 820], [2.5, 1500, 820], [3, 400, 320], [5.9, 400, 320]];
  const away = ringsAwayFromCursor(buildPlan({ storyboard, timeline: tl, brand }));
  assert.deepEqual(away.map((x) => x.ring.box), [a]);
});

// Camera rules: one emphasis per element, never zoomed across a change of view, no zoomed pan between distant places.
const camStoryboard = {
  title: 'C',
  lang: 'en',
  intro: { title: 'Intro' },
  outro: { title: 'Done' },
  chapters: [
    {
      id: 'c',
      title: 'Camera',
      steps: [
        { id: 'menu', caption: 'Choose **Pictures**.', zoom: 1.8 },
        { id: 'field', caption: 'Type the name.' },
        { id: 'zoom', caption: 'Choose **Edit**.', zoom: 1.8 },
        { id: 'next', caption: 'Choose **Add**.', zoom: 1.8 },
        { id: 'far', caption: 'Choose **Save**.', zoom: 1.8 },
      ],
    },
  ],
};
const camTimeline = {
  app: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 },
  video: { file: 'capture/screen.mp4', width: 3840, height: 2160, fps: 60, duration: 16 },
  frames: [0],
  cuts: [],
  steps: [
    { id: 'menu', start: 0, end: 3, target: box(100, 100, 120, 40), actions: [{ type: 'click', start: 0.3, end: 1.5, t: 1.5, at: [160, 120], box: box(100, 100, 120, 40), label: 'Pictures', nav: true }], shortcuts: [], cursor: [[0, 900, 500], [1.4, 160, 120]] },
    { id: 'field', start: 3, end: 7, target: box(1300, 600, 120, 40), actions: [{ type: 'type', start: 4, end: 6, box: box(1300, 600, 120, 40), keys: [5.5, 5.6, 5.7], label: '' }], shortcuts: [], cursor: [[3, 160, 120], [4.8, 1360, 620]] },
    { id: 'zoom', start: 7, end: 10, target: box(1300, 700, 80, 30), actions: [{ type: 'click', start: 7.2, end: 9.4, t: 9.4, at: [1340, 715], box: box(1300, 700, 80, 30), label: 'Edit' }], shortcuts: [], cursor: [[7, 1360, 620], [9.3, 1340, 715]] },
    { id: 'next', start: 10, end: 12, target: box(1300, 660, 80, 30), actions: [{ type: 'click', start: 10.2, end: 11.4, t: 11.4, at: [1340, 675], box: box(1300, 660, 80, 30), label: 'Add' }], shortcuts: [], cursor: [[10, 1340, 715], [11.3, 1340, 675]] },
    { id: 'far', start: 12, end: 16, target: box(100, 300, 80, 30), actions: [{ type: 'click', start: 13, end: 14.2, t: 14.2, at: [140, 315], box: box(100, 300, 80, 30), label: 'Save' }], shortcuts: [], cursor: [[12, 1340, 675], [14, 140, 315]] },
  ],
};
const camPlan = buildPlan({ storyboard: camStoryboard, timeline: camTimeline, brand });
const stepOf = (id) => camPlan.steps.find((s) => s.id === id);
const keysOf = (id) => camPlan.cameraKeys.filter((k) => k.step === id && !k.nav);

test('a step without zoom stays on the whole screen, its ring on the element', () => {
  const field = stepOf('field');
  for (let f = field.from; f < field.to; f++) assert.ok(cameraAt(camPlan, f).z <= 1.0001);
  assert.equal(field.rings.length, 1);
});

test('a click that loads another view pulls the camera back to the whole screen', () => {
  const menu = stepOf('menu');
  const nav = camPlan.cameraKeys.find((k) => k.nav);
  assert.ok(nav, 'a pull-back key');
  assert.equal(nav.cam.z, 1);
  assert.ok(nav.f > menu.clicks[0].f && nav.f < menu.to);
});

test('a step that zooms goes straight in, and its ring waits until the camera has arrived', () => {
  const zoom = stepOf('zoom');
  const k = keysOf('zoom');
  assert.equal(k.length, 1);
  assert.equal(k[0].f, zoom.from);
  assert.ok(k[0].cam.z > 1.05);
  assert.ok(zoom.rings[0].from >= zoom.from + Math.round(brand.camera.duration * 0.6 * fps) - 1, 'no ring on the whole screen before the zoom');
  assert.ok(zoom.rings[0].from < zoom.rings[0].hit);
});

test('during a zoom the spotlight is not on the element before', () => {
  const zoom = stepOf('zoom');
  const before = stepOf('field').rings.at(-1);
  assert.ok(zoom.rings[0].from - before.to < 2 * fps, 'close enough to share a run without the fix');
  for (let f = zoom.from; f < zoom.rings[0].from; f++) assert.notEqual(highlightAt(camPlan, f)?.ring, before, `frame ${f}`);
  assert.equal(highlightAt(camPlan, zoom.rings[0].from).ring, zoom.rings[0]);
  assert.deepEqual(highlightAt(camPlan, zoom.rings[0].from).box, zoom.rings[0].box, 'its own spotlight, no glide from the element before');
});

test('the camera stays zoomed for a target inside the close-up, and goes through the whole screen to a distant one', () => {
  const next = stepOf('next');
  const far = stepOf('far');
  const held = stepOf('zoom').cam;
  assert.equal(keysOf('next').length, 0, 'no move between two close-ups of one area');
  for (let f = next.from; f < next.to; f++) {
    const c = cameraAt(camPlan, f);
    assert.ok(c.z > 1.05, 'still zoomed in the same area');
    assert.ok(Math.hypot(c.cx - held.cx, c.cy - held.cy) < 1, `no pan at frame ${f}`);
  }
  assert.ok(keysOf('far').some((k) => k.cam.z <= 1.0001 && k.f === far.from), 'out to the whole screen first');
  const minZ = Math.min(...Array.from({ length: far.to - far.from }, (_, i) => cameraAt(camPlan, far.from + i).z));
  assert.ok(minZ < 1.01, `${minZ}`);
});

test('a growing caption keeps the words before it and needs reading time for its own words only', () => {
  const sb = structuredClone(camStoryboard);
  sb.chapters[0].steps[0].caption = 'A new picture?';
  sb.chapters[0].steps[1] = { id: 'field', caption: 'This button on your first page takes you to it.', continues: true };
  const p = buildPlan({ storyboard: sb, timeline: camTimeline, brand });
  const c = p.captions.find((x) => x.prefix);
  assert.equal(c.text, 'A new picture? This button on your first page takes you to it.');
  assert.equal(c.prefix, 'A new picture?');
  assert.equal(c.read, 'This button on your first page takes you to it.');
  assert.ok((c.to - c.from) / fps >= readingTime(c.read, p.pace) - 1e-6);
  assert.ok(toSrt(p).includes('A new picture? This button'));
});

test('after each card the screen shows still and whole before the first caption', () => {
  const opens = plan.pieces.filter((p) => p.kind === 'open');
  assert.equal(opens.length, 2, 'after the intro and after the chapter card');
  for (const o of opens) {
    assert.ok(!plan.captions.some((c) => c.from < o.from + o.duration && c.to > o.from), 'no caption over it');
    assert.ok(!plan.cards.some((c) => c.from < o.from + o.duration && c.to > o.from), 'no card over it');
    assert.equal(cameraAt(plan, o.from).z, 1);
  }
  assert.equal(opens[0].duration, Math.round(PACES.relaxed.open * fps));
});

test('ring: false on a step drops the rings of its clicks, not of a ringed focus', () => {
  const sb = structuredClone(camStoryboard);
  sb.chapters[0].steps[2].ring = false;
  const tl = structuredClone(camTimeline);
  const p = buildPlan({ storyboard: sb, timeline: tl, brand });
  assert.equal(p.steps.find((s) => s.id === 'zoom').rings.length, 0);
  tl.steps[2].actions.unshift({ type: 'focus', ring: true, start: 7.1, end: null, box: box(1200, 650, 300, 120), label: '' });
  const q = buildPlan({ storyboard: sb, timeline: tl, brand });
  assert.equal(q.steps.find((s) => s.id === 'zoom').rings.length, 1);
});

test('the title card stays until its title is read, with time to spare, never under the minimum', () => {
  const short = buildPlan({ storyboard: camStoryboard, timeline: camTimeline, brand: { ...brand, timing: {} } });
  assert.equal(short.cards[0].to, Math.round(INTRO.min * RULES.fps), 'a one-word title holds the minimum');
  const title = 'See the new pictures of your sponsored child and download them to keep';
  const long = buildPlan({ storyboard: { ...camStoryboard, intro: { title, subtitle: 'MyCompassion' } }, timeline: camTimeline, brand: { ...brand, timing: {} } });
  const need = readingTime(`${title} MyCompassion`, PACES.relaxed) + INTRO.extra;
  assert.ok(need > INTRO.min);
  assert.equal(long.cards[0].to, Math.round(need * RULES.fps), 'a long title holds its reading time plus the extra');
});

test('a phone capture makes a portrait video: the screen fills the stage, the caption at the bottom, taps and swipes', () => {
  const vp = phoneViewport(brand);
  assert.equal(vp.width, 390);
  // The camera fixture, shrunk onto the phone's screen.
  const sx = vp.width / 1920;
  const sy = vp.height / 1080;
  const shrink = (b) => b && { x: b.x * sx, y: b.y * sy, width: b.width * sx, height: b.height * sy };
  const tl = structuredClone(camTimeline);
  tl.app = { viewport: vp, deviceScaleFactor: 3, touch: true };
  for (const st of tl.steps) {
    st.target = shrink(st.target);
    st.cursor = st.cursor.map(([t, x, y]) => [t, x * sx, y * sy]);
    for (const a of st.actions) {
      a.box = shrink(a.box);
      if (a.at) a.at = [a.at[0] * sx, a.at[1] * sy];
    }
  }
  tl.steps[1].actions.unshift({ type: 'scroll', start: 3.2, end: 3.9, swipe: [{ start: 3.2, end: 3.9, from: [200, 450], to: [200, 150] }] });
  const p = buildPlan({ storyboard: camStoryboard, timeline: tl, brand });
  assert.equal(p.format, 'portrait');
  assert.deepEqual([p.width, p.height], [FORMATS.portrait.width, FORMATS.portrait.height]);
  assert.ok(p.touch);
  // The screen fills the stage, whole, at the stage's width less the inset; the caption sits at the bottom over it.
  assert.equal(p.geo.band, FORMATS.portrait.captionBand);
  const m = p.width * brand.layout.inset;
  assert.ok(Math.abs(p.geo.oy - m) < 1 && Math.abs(p.height - m - (p.geo.oy + p.geo.sh)) < 1, 'inset all round');
  assert.ok(Math.abs(p.geo.sw - p.width * (1 - 2 * brand.layout.inset)) < 1);
  assert.ok(p.captions.every((c) => c.position === 'bottom'));
  // A target in a bottom tab bar is framed above the caption.
  const tab = structuredClone(tl);
  tab.steps[0].target = { x: 20, y: vp.height - 50, width: 80, height: 40 };
  const t = buildPlan({ storyboard: camStoryboard, timeline: tab, brand });
  const seen = projectBox(t.steps[0].cam, boxToStage(t.geo, tab.steps[0].target));
  assert.ok(seen.y + seen.height <= t.height - t.geo.band + 0.5, 'the tab bar target shows above the caption');
  assert.equal(p.swipes.length, 1);
  assert.deepEqual([p.swipes[0].a, p.swipes[0].b], [{ x: 200, y: 450 }, { x: 200, y: 150 }]);
  assert.ok(p.swipes[0].to > p.swipes[0].from);
  assert.equal(cameraAt(p, p.steps[0].from).cx, p.width / 2, 'the whole screen by default');
  // The next landscape plan gets the landscape stage back.
  const q = buildPlan({ storyboard: camStoryboard, timeline: camTimeline, brand });
  assert.deepEqual([q.width, q.height, q.format, q.touch], [1920, 1080, 'landscape', false]);
  assert.equal(RULES.width, 1920);
});

test('a phone viewport is even on both sides, so the encoder accepts the video at any scale', () => {
  for (const width of [360, 376, 390, 394, 412, 430]) {
    const vp = phoneViewport(brand, width);
    assert.equal(vp.height % 2, 0, `height ${vp.height} for width ${width}`);
  }
  // 375 used to give 375×689: a 1125×2067 video, which libx264 with yuv420p refuses.
  assert.throws(() => phoneViewport(brand, 375), /even number/);
  assert.throws(() => phoneViewport(brand, 393), /even number/);
});

test('the fingertip eases like the capture swipe: cubic in and out', () => {
  assert.equal(ease(0), 0);
  assert.equal(ease(0.5), 0.5);
  assert.equal(ease(1), 1);
  assert.equal(ease(0.25), 4 * 0.25 ** 3);
});
