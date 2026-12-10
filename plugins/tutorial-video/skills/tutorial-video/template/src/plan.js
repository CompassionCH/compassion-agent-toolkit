// The plan: storyboard + timeline + brand → every frame's timing, camera,
// captions and events. Pure functions, shared by the composition (src/) and
// the quality scripts (scripts/), so what is checked is what is rendered.

export const RULES = {
  fps: 60,
  width: 1920,
  height: 1080,
  deviceScaleFactor: 2,
  zoomMin: 1,
  zoomMax: 2,
  captionMinPx: 32,
  safeMargin: 0.05, // title-safe margin, share of each side
  contrastMin: 4.5, // WCAG AA, normal text
  frozenMax: 2, // longest still stretch without a caption, seconds
  chapterMin: 60,
  cursorNear: 64, // screen CSS px: the pointer is on, or right beside, a ringed element
  format: 'landscape',
};

/**
 * The video's two formats. A capture taller than wide (a phone) makes a
 * portrait video: the screen fills the stage and the caption sits at the
 * bottom over it, as in landscape; captionBand is the height kept clear of
 * targets.
 */
export const FORMATS = {
  landscape: { width: 1920, height: 1080, deviceScaleFactor: 2, captionBand: 260 },
  portrait: { width: 1080, height: 1920, deviceScaleFactor: 3, captionBand: 400 },
};

export const formatOf = (viewport) => (viewport && viewport.height > viewport.width ? 'portrait' : 'landscape');

/** Sets the stage to the capture's format; buildPlan calls it. One project makes one format. */
export function setFormat(viewport) {
  const name = formatOf(viewport);
  const f = FORMATS[name];
  Object.assign(RULES, { format: name, width: f.width, height: f.height, deviceScaleFactor: f.deviceScaleFactor });
  Object.assign(WIDE, { cx: f.width / 2, cy: f.height / 2 });
  return name;
}

/** The caption band's height: `layout.captionBand`, or in portrait `layout.portrait.captionBand`. */
export const bandOf = (brand) => (RULES.format === 'portrait' ? brand.layout?.portrait?.captionBand : brand.layout?.captionBand) ?? FORMATS[RULES.format].captionBand;

/**
 * The phone viewport (CSS px) whose screen fills the portrait stage, `width`
 * wide: the capture's default with `phone: true`. Both sides are even: the
 * video encoder (libx264, yuv420p) refuses an odd size, whatever the scale.
 */
export function phoneViewport(brand, width = 390) {
  if (!Number.isInteger(width) || width % 2) throw new Error(`The phone width must be an even number of CSS px, not ${width}: the video encoder refuses an odd size (try ${Math.round(width) + 1})`);
  const f = FORMATS.portrait;
  const inset = brand.layout?.portrait?.inset ?? brand.layout?.inset ?? 0;
  const w = f.width * (1 - 2 * inset);
  const h = f.height - 2 * f.width * inset;
  return { width, height: 2 * Math.round((width * h) / w / 2) };
}

/** The easing of every capture move (pointer, swipe) and of the fingertip the video draws along a swipe: cubic in and out. */
export const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/** Actions that act on the app; a step with none of them only shows something. */
export const ACTS = ['click', 'type', 'hover', 'press', 'scroll', 'goto'];
/** Step kinds in the storyboard: an action (the default) or an orientation, which says what the screen shows and acts on nothing. */
export const KINDS = ['action', 'orientation'];

const sbSteps = (storyboard) => storyboard.chapters.flatMap((c) => c.steps);

/** Storyboard steps whose kind is not one of KINDS, as messages for npm run check. */
export function unknownKinds(storyboard) {
  return sbSteps(storyboard).filter((s) => s.kind !== undefined && !KINDS.includes(s.kind)).map((s) => `step "${s.id}": unknown kind "${s.kind}", use ${KINDS.join(' or ')}`);
}

/**
 * Captured orientation steps that act, or ring nothing, as messages for npm
 * run check. A scroll the helper made to reach the ringed element (auto) is
 * not acting.
 */
export function orientationProblems(storyboard, timeline) {
  const out = [];
  for (const s of sbSteps(storyboard).filter((x) => x.kind === 'orientation')) {
    const captured = timeline.steps.find((x) => x.id === s.id);
    if (!captured) continue;
    const acting = [...new Set(captured.actions.filter((a) => ACTS.includes(a.type) && !a.auto).map((a) => a.type))];
    if (acting.length) out.push(`step "${s.id}" is an orientation step but acts (${acting.join(', ')}): move the action to a step of its own`);
    if (!captured.actions.some((a) => a.type === 'focus' && a.ring)) out.push(`step "${s.id}" is an orientation step but rings nothing: cap.focus(…, { ring: true }) on what its caption names`);
  }
  return out;
}

/**
 * How fast the video goes, chosen per storyboard ("pace"). The composition
 * reads the timing fields, the capture helper the `capture` ones.
 * - relaxed (default): beginners and non-technical viewers. Each caption is
 *   read before its action starts, captions stay up at about 130 words a
 *   minute, and the cursor, typing and camera move slowly.
 * - brisk: viewers who already know the app.
 */
export const PACES = {
  relaxed: {
    captionBase: 1.5, // seconds on screen: base + words / wordsPerSecond
    wordsPerSecond: 2.2,
    readFirst: 0.5, // share of a caption's reading time shown before its step acts
    readFirstMax: 2.5, // seconds
    holdAfterClick: 1.2, // seconds between a click and the next camera move
    resultMin: 2.5, // seconds a ringed result (cap.focus with ring) stays on screen
    camera: 1.2, // seconds per camera move
    open: 0.8, // seconds of still, wide screen after a card, before the first caption
    chapterMax: 120,
    // leadIn stays short: the cursor sets off while the camera moves, and the read-first lead holds once both have arrived.
    capture: { charsPerSecond: 7, leadIn: 0.3, beforeClick: 0.45, afterClick: 1.3, afterType: 0.9, afterPress: 1, afterLoad: 1.2, dwell: 1, moveMin: 0.6, moveMax: 1.3, pxPerSecond: 1300, scroll: 1.3 },
  },
  brisk: {
    captionBase: 1,
    wordsPerSecond: 3,
    readFirst: 0,
    readFirstMax: 0,
    holdAfterClick: 0.6,
    resultMin: 1.5,
    camera: 0.9,
    open: 0.5,
    chapterMax: 90,
    capture: {},
  },
};

/** The storyboard's pace, with its name. An unknown name throws. */
export function paceOf(storyboard) {
  const name = storyboard?.pace ?? 'relaxed';
  if (typeof name !== 'string' || !Object.hasOwn(PACES, name)) throw new Error(`Unknown pace "${name}" in the storyboard: use ${Object.keys(PACES).join(' or ')}`);
  return { name, ...PACES[name] };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, p) => a + (b - a) * p;

export const plainText = (text) => (text ?? '').replace(/\*\*/g, '');
export const wordCount = (text) => plainText(text).split(/\s+/).filter(Boolean).length;
export const readingTime = (text, pace = PACES.relaxed) => (text ? pace.captionBase + wordCount(text) / pace.wordsPerSecond : 0);

/** The outro checklist's rhythm, in seconds: the first item's tick, the gap to the next, the tick's own spring. */
export const CHECKLIST = { first: 0.6, step: 0.35, tick: 0.5 };

/** The intro card's hold, in seconds: never under `min` (or the brand's `timing.intro`), else the title's reading time plus `extra`. */
export const INTRO = { min: 4.5, extra: 1.5 };

/**
 * The outro's seconds: `brand.json` `timing.outro`, or longer for a
 * checklist, so that every item is ticked in and the list can be read.
 */
export function outroTime(outro, pace, base) {
  const items = outro?.items ?? [];
  if (!items.length) return base;
  const ticked = CHECKLIST.first + (items.length - 1) * CHECKLIST.step + CHECKLIST.tick + 1;
  const read = CHECKLIST.first + readingTime([outro.title, ...items].join(' '), pace);
  return Math.max(base, ticked, read);
}

/** Split "Choose **Save**." into [{text:'Choose '},{text:'Save',bold:true},{text:'.'}]. */
export function parseEmphasis(text) {
  return (text ?? '').split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((part) =>
    part.startsWith('**') ? { text: part.slice(2, -2), bold: true } : { text: part },
  );
}

/** Texts in the requested language: translations[lang] overrides by key. */
export function texts(storyboard, lang = storyboard.lang) {
  const t = (lang && lang !== storyboard.lang && storyboard.translations?.[lang]) || {};
  const pick = (key, fallback) => t[key] ?? fallback ?? '';
  return {
    lang: lang ?? storyboard.lang,
    intro: { title: pick('intro.title', storyboard.intro?.title), subtitle: pick('intro.subtitle', storyboard.intro?.subtitle) },
    outro: { title: pick('outro.title', storyboard.outro?.title), subtitle: pick('outro.subtitle', storyboard.outro?.subtitle), items: t['outro.items'] ?? storyboard.outro?.items },
    chapter: (c) => pick(`chapter:${c.id}`, c.title),
    caption: (s) => pick(s.id, s.caption),
    label: (s) => pick(`label:${s.id}`, s.label),
  };
}

// ---------------------------------------------------------------- fonts

/**
 * Folders outside the project that hold brand font files given by "path".
 * scripts/fonts.mjs links each as public/fonts/external/<index>: Remotion's
 * server follows a linked folder but refuses a linked file.
 */
export function fontDirs(brand) {
  const dirs = [];
  for (const f of brand.font.files) {
    if (!f.path) continue;
    const dir = f.path.split(/[\\/]/).slice(0, -1).join('/');
    if (!dirs.includes(dir)) dirs.push(dir);
  }
  return dirs;
}

/** The public/ URL of each brand font file, in brand.font.files order. */
export function fontUrls(brand) {
  const dirs = fontDirs(brand);
  return brand.font.files.map((f) => {
    if (f.url) return f.url;
    const parts = f.path.split(/[\\/]/);
    const name = parts.pop();
    return `fonts/external/${dirs.indexOf(parts.join('/'))}/${name}`;
  });
}

// ---------------------------------------------------------------- geometry

/**
 * Where the captured screen sits on the stage at zoom 1: centred on the
 * stage, the caption floating over it; on the portrait stage as large as
 * fits.
 */
export function stageGeometry(brand, viewport) {
  const band = bandOf(brand);
  if (RULES.format === 'portrait') {
    const inset = brand.layout?.portrait?.inset ?? brand.layout?.inset ?? 0;
    const m = RULES.width * inset;
    const k = Math.min((RULES.width - 2 * m) / viewport.width, (RULES.height - 2 * m) / viewport.height);
    const sw = viewport.width * k;
    const sh = viewport.height * k;
    return { k, sw, sh, ox: (RULES.width - sw) / 2, oy: (RULES.height - sh) / 2, band };
  }
  const inset = brand.layout?.inset ?? 0;
  const k = (RULES.width * (1 - 2 * inset)) / viewport.width;
  const sw = viewport.width * k;
  const sh = viewport.height * k;
  return { k, sw, sh, ox: (RULES.width - sw) / 2, oy: (RULES.height - sh) / 2, band };
}

export const toStage = (geo, p) => ({ x: geo.ox + p.x * geo.k, y: geo.oy + p.y * geo.k });
export const boxToStage = (geo, b) => b && { x: geo.ox + b.x * geo.k, y: geo.oy + b.y * geo.k, width: b.width * geo.k, height: b.height * geo.k };

/** Camera {z, cx, cy}: zoom and the stage point at the frame centre. */
export function viewOf(cam) {
  const w = RULES.width / cam.z;
  const h = RULES.height / cam.z;
  return { x: cam.cx - w / 2, y: cam.cy - h / 2, w, h, z: cam.z };
}

export const project = (cam, p) => {
  const v = viewOf(cam);
  return { x: (p.x - v.x) * v.z, y: (p.y - v.y) * v.z };
};

export function projectBox(cam, b) {
  const a = project(cam, { x: b.x, y: b.y });
  return { x: a.x, y: a.y, width: b.width * cam.z, height: b.height * cam.z };
}

/**
 * Keep the view inside the captured screen once it is smaller than the
 * screen (no stage margin shows in a close-up), else centred on the stage.
 * low lets the view pan down further, until the screen's bottom edge rises
 * to the top of the caption band: a target at the bottom of the screen (a
 * notice) then shows above the caption, which stays at the bottom.
 */
function clampCam(cam, geo, low = false) {
  const z = clamp(cam.z, RULES.zoomMin, RULES.zoomMax);
  const w = RULES.width / z;
  const h = RULES.height / z;
  const axis = (c, size, start, len, stage, extra = 0) => {
    const lo = size <= len ? start + size / 2 : stage / 2;
    const hi = (size <= len ? start + len - size / 2 : stage / 2) + extra;
    return clamp(c, lo, hi);
  };
  const cy = axis(cam.cy, h, geo.oy, geo.sh, RULES.height, low ? (geo.band ?? 0) / z : 0);
  return { z, cx: axis(cam.cx, w, geo.ox, geo.sw, RULES.width), cy, ...(low ? { low } : {}) };
}

export const WIDE = { z: 1, cx: RULES.width / 2, cy: RULES.height / 2 };

/** The frame area left for the target once the caption band is taken. */
export function freeArea(brand, captionPosition) {
  const band = bandOf(brand);
  const m = RULES.height * RULES.safeMargin;
  return captionPosition === 'top'
    ? { x: m, y: band, width: RULES.width - 2 * m, height: RULES.height - band - m }
    : { x: m, y: m, width: RULES.width - 2 * m, height: RULES.height - band - m };
}

export function cameraFor(brand, geo, box, { mode, zoom, low }, captionPosition = 'bottom') {
  if (mode === 'wide' || !box) return WIDE;
  const b = boxToStage(geo, box);
  const free = freeArea(brand, captionPosition);
  const pad = brand.layout?.targetPadding ?? 40;
  const fit = Math.min((free.width - 2 * pad) / b.width, (free.height - 2 * pad) / b.height);
  const z = clamp(Math.min(fit, zoom ?? brand.camera?.zoom ?? 1.8), RULES.zoomMin, RULES.zoomMax);
  const ax = free.x + free.width / 2;
  const ay = free.y + free.height / 2;
  // Put the box centre on the free area's centre: frame = (stage - view) * z.
  const vx = b.x + b.width / 2 - ax / z;
  const vy = b.y + b.height / 2 - ay / z;
  return clampCam({ z, cx: vx + RULES.width / z / 2, cy: vy + RULES.height / z / 2 }, geo, low);
}

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export function captionBandRect(brand, position) {
  const band = bandOf(brand);
  return position === 'top' ? { x: 0, y: 0, width: RULES.width, height: band } : { x: 0, y: RULES.height - band, width: RULES.width, height: band };
}

// ---------------------------------------------------------------- motion

/** Critically damped spring, 0→1 over `duration` seconds: no overshoot, no linear segment. */
export function springProgress(t, duration) {
  if (t <= 0) return 0;
  if (t >= duration) return 1;
  const w = 7.43 / duration; // reaches 99.5 % at `duration`
  const raw = (x) => 1 - (1 + w * x) * Math.exp(-w * x);
  return raw(t) / raw(duration);
}

function blendCam(a, b, p, geo) {
  const dist = Math.hypot(b.cx - a.cx, b.cy - a.cy);
  // Far pans between two close-ups pull back a little mid-way, like a camera operator.
  const dip = Math.min(a.z, b.z) > 1.05 ? Math.min(1, dist / RULES.width) * 0.45 * Math.sin(Math.PI * p) : 0;
  const lz = lerp(Math.log(a.z), Math.log(b.z), p) - dip;
  // A move to or from a low framing keeps its limit, so the camera arrives where it was framed.
  return clampCam({ z: Math.exp(lz), cx: lerp(a.cx, b.cx, p), cy: lerp(a.cy, b.cy, p) }, geo, Boolean(a.low || b.low));
}

/** Camera at output frame f from the plan's keyframes. */
export function cameraAt(plan, f) {
  const keys = plan.cameraKeys;
  let from = keys[0].cam;
  let to = keys[0].cam;
  let start = keys[0].f;
  let dur = 0;
  for (const k of keys) {
    if (k.f > f) break;
    from = dur ? blendCam(from, to, springProgress((k.f - start) / plan.fps, dur), plan.geo) : to;
    to = k.cam;
    start = k.f;
    dur = k.snap ? 0 : k.duration;
  }
  if (!dur) return to;
  return blendCam(from, to, springProgress((f - start) / plan.fps, dur), plan.geo);
}

// ---------------------------------------------------------------- time

/** Source seconds shown at output frame f. */
export function sourceAt(plan, f) {
  for (const p of plan.pieces) {
    if (f < p.from + p.duration) return p.freeze ? p.src : p.src + (Math.max(f, p.from) - p.from) / plan.fps;
  }
  const last = plan.pieces.at(-1);
  return last.freeze ? last.src : last.src + last.duration / plan.fps;
}

/** Output frame that shows source second t (a cut maps to the frame after it). */
export function outputAt(plan, t) {
  let lastEnd = 0;
  for (const p of plan.playing) {
    const end = p.src + p.duration / plan.fps;
    if (t < p.src) return p.from;
    if (t < end) return p.from + Math.round((t - p.src) * plan.fps);
    lastEnd = p.from + p.duration;
  }
  return lastEnd;
}

/** Cursor position (screen CSS px) at source second t. */
export function cursorAt(plan, t) {
  const path = plan.cursor;
  if (!path.length) return null;
  if (t <= path[0][0]) return { x: path[0][1], y: path[0][2] };
  for (let i = 1; i < path.length; i++) {
    if (t <= path[i][0]) {
      const [t0, x0, y0] = path[i - 1];
      const [t1, x1, y1] = path[i];
      const p = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
      return { x: lerp(x0, x1, p), y: lerp(y0, y1, p) };
    }
  }
  const l = path.at(-1);
  return { x: l[1], y: l[2] };
}

/**
 * The highlight at output frame f: its run, the ring in use and the box
 * (screen CSS px) the spotlight frames. Within a run the box glides from one
 * ring's element to the next over `glide` seconds.
 */
export function highlightAt(plan, f, glide = 0.5) {
  const run = plan.highlights.find((r) => f >= r.from && f < r.to);
  if (!run) return null;
  let i = 0;
  for (let j = 0; j < run.rings.length; j++) if (run.rings[j].from <= f) i = j;
  const ring = run.rings[i];
  if (i === 0) return { run, ring, box: ring.box };
  const a = run.rings[i - 1].box;
  const b = ring.box;
  const p = springProgress((f - ring.from) / plan.fps, glide);
  return { run, ring, box: { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), width: lerp(a.width, b.width, p), height: lerp(a.height, b.height, p) } };
}

// ---------------------------------------------------------------- build

/**
 * @param {{storyboard:any, timeline:any, brand:any, lang?:string}} input
 */
export function buildPlan({ storyboard, timeline, brand, lang }) {
  setFormat(timeline.app.viewport);
  const fps = RULES.fps;
  const tx = texts(storyboard, lang);
  const pace = paceOf(storyboard);
  const geo = stageGeometry(brand, timeline.app.viewport);
  const timing = { intro: INTRO.min, chapterCard: 1.6, outro: 3.4, open: pace.open, ...(brand.timing ?? {}) };
  // The title card stays until its words are read, with time to spare.
  timing.intro = Math.max(timing.intro, readingTime([tx.intro.title, tx.intro.subtitle].filter(Boolean).join(' '), pace) + INTRO.extra);
  const camDuration = brand.camera?.duration ?? pace.camera;
  const cuts = timeline.cuts ?? [];
  const byId = new Map(timeline.steps.map((s) => [s.id, s]));

  // Storyboard order decides the video; the timeline supplies times and boxes.
  const chapters = storyboard.chapters
    .map((c) => ({ ...c, steps: c.steps.filter((s) => byId.has(s.id)).map((s) => ({ sb: s, cap: byId.get(s.id) })) }))
    .filter((c) => c.steps.length);
  const flat = chapters.flatMap((c) => c.steps);
  flat.forEach((s, i) => {
    s.srcStart = s.cap.start;
    s.srcEnd = i + 1 < flat.length ? flat[i + 1].cap.start : s.cap.end;
    // Source sub-ranges left once the loading cuts are removed.
    let ranges = [[s.srcStart, s.srcEnd]];
    for (const [a, b] of cuts) {
      ranges = ranges.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > 1e-3)));
    }
    s.ranges = ranges;
    s.natural = ranges.reduce((n, [x, y]) => n + y - x, 0);
    s.caption = tx.caption(s.sb);
    s.read = s.caption;
    s.hold = 0;
    s.lead = 0;
    // Where the read-first pause goes: once the pointer has reached the
    // element (the capture's readAt), so the eye is on it while the caption
    // is read; else at the step's start. Only before the step's first action,
    // since the pause comes before what it announces. A readAt inside a
    // loading cut moves to the cut's end.
    const acting = s.cap.actions.filter((a) => ACTS.includes(a.type)).map((a) => a.t ?? a.start);
    const at = s.cap.readAt != null && !(s.cap.readAt > Math.min(...acting)) ? s.cap.readAt : null;
    const range = at == null ? null : ranges.find(([, y]) => at < y);
    // Without one, the pause opens the step's first frame that the cuts keep.
    const opening = ranges[0]?.[0] ?? s.srcStart;
    s.leadAt = range && at > opening + 1e-3 ? Math.max(at, range[0]) : opening;
    s.leadOpens = s.leadAt === opening;
  });

  // Seconds of the step's capture shown before source second t, loading cuts removed.
  const offsetIn = (s, t) => {
    let o = 0;
    for (const [x, y] of s.ranges) {
      if (t < x) return o;
      if (t < y) return o + t - x;
      o += y - x;
    }
    return o;
  };
  // Output seconds from the step's start to source second t, read-first pause included.
  const outOffset = (s, t) => offsetIn(s, t) + (t >= s.leadAt ? s.lead : 0);
  // Output seconds the step lasts after source second t.
  const left = (s, t) => s.lead + s.natural + s.hold - outOffset(s, t);

  // Growing captions: a step that continues the one before keeps its text on
  // screen and adds its own; only the added words need reading time.
  for (const c of chapters) {
    c.steps.forEach((s, i) => {
      const before = c.steps[i - 1];
      if (!s.sb.continues || !before?.caption || !s.caption) return;
      s.prefix = before.caption;
      s.caption = `${before.caption} ${s.read}`;
    });
  }

  // Caption blocks: consecutive steps with the same text read as one caption.
  const blocks = [];
  for (const c of chapters) {
    let cur = null;
    for (const s of c.steps) {
      if (cur && s.caption && s.caption === cur.text) cur.steps.push(s);
      else blocks.push((cur = { text: s.caption, read: s.read, prefix: s.prefix, steps: [s] }));
    }
  }

  // Read first: a caption that announces an action is on screen, on a still
  // frame, for part of its reading time before its first action starts.
  // An orientation step acts on nothing, even when focus had to scroll its element into view.
  const acts = (s) => s.sb.kind !== 'orientation' && s.cap.actions.some((a) => ACTS.includes(a.type));
  for (const b of blocks) {
    const s = b.steps.find(acts);
    if (b.text && s) s.lead = Math.min(pace.readFirstMax, pace.readFirst * readingTime(b.read, pace));
  }

  // Holds: a caption stays long enough to read; a click is followed by a
  // pause before the camera moves on.
  for (const b of blocks) {
    const need = readingTime(b.read, pace) + 0.3;
    const have = b.steps.reduce((n, s) => n + s.lead + s.natural, 0);
    if (need > have) b.steps.at(-1).hold += need - have;
  }
  for (const s of flat) {
    const clicks = s.cap.actions.filter((a) => a.type === 'click').map((a) => a.t);
    if (!clicks.length) continue;
    const after = left(s, Math.max(...clicks));
    if (after < pace.holdAfterClick + 0.05) s.hold += pace.holdAfterClick + 0.05 - after;
  }
  // A ringed result is how the viewer knows it worked: it stays long enough to see.
  for (const s of flat) {
    for (const a of s.cap.actions) {
      if (a.type !== 'focus' || !a.ring) continue;
      const after = left(s, a.start);
      if (after < pace.resultMin) s.hold += pace.resultMin - after;
    }
  }

  // Lay out the output timeline in seconds, then snap to frames.
  const segs = [];
  let t = 0;
  const push = (seg, dur) => {
    segs.push({ ...seg, start: t, end: t + dur });
    t += dur;
  };
  const firstSrc = flat[0].srcStart;
  push({ kind: 'intro', freezeAt: firstSrc }, timing.intro);
  chapters.forEach((c, ci) => {
    const prevEnd = ci === 0 ? firstSrc : chapters[ci - 1].steps.at(-1).srcEnd;
    if (timing.chapterCard > 0) {
      push({ kind: 'card-out', chapter: ci, freezeAt: prevEnd }, timing.chapterCard / 2);
      push({ kind: 'card-in', chapter: ci, freezeAt: c.steps[0].srcStart }, timing.chapterCard / 2);
    }
    // After a card, the screen first shows whole and still, without a
    // caption: no caption or camera move starts while the card fades.
    if ((ci === 0 || timing.chapterCard > 0) && timing.open > 0) push({ kind: 'open', chapter: ci, freezeAt: c.steps[0].srcStart }, timing.open);
    for (const s of c.steps) {
      s.outStart = t;
      s.leadOut = t;
      let held = !(s.lead > 0);
      const lead = () => {
        if (held) return;
        held = true;
        s.leadOut = t;
        push({ kind: 'lead', step: s.sb.id, freezeAt: s.leadAt }, s.lead);
      };
      for (const [x, y] of s.ranges) {
        if (s.leadAt <= x) lead();
        if (!held && s.leadAt < y) {
          // The pointer has reached the element: the screen holds while the caption is read.
          push({ kind: 'play', step: s.sb.id, src: x }, s.leadAt - x);
          lead();
          push({ kind: 'play', step: s.sb.id, src: s.leadAt }, y - s.leadAt);
        } else push({ kind: 'play', step: s.sb.id, src: x }, y - x);
      }
      lead();
      if (s.hold > 0) push({ kind: 'hold', step: s.sb.id, freezeAt: s.srcEnd - 1 / fps }, s.hold);
      s.outEnd = t;
    }
  });
  push({ kind: 'outro', freezeAt: flat.at(-1).srcEnd - 1 / fps }, outroTime(tx.outro, pace, timing.outro));

  const F = (sec) => Math.round(sec * fps);
  const pieces = segs
    .map((g) => ({ ...g, from: F(g.start), duration: F(g.end) - F(g.start) }))
    .filter((p) => p.duration > 0)
    .map((g) => ({ kind: g.kind, step: g.step, chapter: g.chapter, from: g.from, duration: g.duration, src: g.kind === 'play' ? g.src : g.freezeAt, freeze: g.kind !== 'play' }));
  const base = {
    fps,
    width: RULES.width,
    height: RULES.height,
    format: RULES.format,
    touch: !!timeline.app.touch,
    durationInFrames: F(t),
    pace,
    cameraDuration: camDuration,
    geo,
    viewport: timeline.app.viewport,
    video: timeline.video,
    keyboard: storyboard.keyboard ?? 'mac',
    pieces,
    playing: pieces.filter((p) => !p.freeze),
    cursor: flat.flatMap((s) => s.cap.cursor ?? []).sort((a, b) => a[0] - b[0]),
  };

  // Cards and chapters.
  const cardSegs = (kind, ci) => segs.filter((g) => (kind === 'chapter' ? g.kind.startsWith('card') && g.chapter === ci : g.kind === kind));
  /** @type {{kind: 'intro'|'chapter'|'outro', from: number, to: number, title: string, subtitle?: string, items?: string[], index?: number}[]} */
  const cards = [{ kind: 'intro', from: 0, to: F(timing.intro), title: tx.intro.title, subtitle: tx.intro.subtitle }];
  const outChapters = chapters.map((c, ci) => {
    const cs = cardSegs('chapter', ci);
    const from = cs.length ? F(cs[0].start) : F(c.steps[0].outStart);
    if (cs.length) cards.push({ kind: 'chapter', index: ci, from, to: F(cs.at(-1).end), title: tx.chapter(c) });
    return { index: ci, id: c.id, title: tx.chapter(c), from, contentFrom: F(c.steps[0].outStart), to: F(c.steps.at(-1).outEnd), target: c.steps.reduce((n, s) => n + (s.sb.target_s ?? 0), 0) };
  });
  cards.push({ kind: 'outro', from: F(segs.at(-1).start), to: F(t), title: tx.outro.title, subtitle: tx.outro.subtitle, items: tx.outro.items });

  // Steps: frames, camera, caption position, actions.
  const lastCutStart = (after) => cuts.map(([a]) => a).filter((a) => a >= after).sort((a, b) => a - b)[0] ?? Infinity;
  // The output frame where the next cut after source second t starts; none: never (the ring runs to its step's end, hold included).
  const cutOut = (t) => (lastCutStart(t) === Infinity ? Infinity : outputAt(base, lastCutStart(t)));
  const steps = flat.map((s) => {
    const ci = chapters.findIndex((c) => c.steps.includes(s));
    // The whole screen unless the step asks to zoom: a ring on the full screen
    // is enough to show an element; zoom only one too small to see there.
    const camOpts = { mode: s.sb.camera ?? (s.cap.target && s.sb.zoom != null ? 'target' : 'wide'), zoom: s.sb.zoom };
    // The caption stays at the bottom in every shot: a caption that jumps to
    // the top for a target low on the screen confuses the viewer. Such a
    // target is framed by panning further down instead. Portrait too.
    const position = 'bottom';
    // Only when that helps: a target too tall to clear the caption at any
    // framing keeps the usual one, as it did before.
    const frameFor = (mode) => {
      const opts = { ...camOpts, mode };
      let cam = cameraFor(brand, geo, s.cap.target, opts, position);
      if (s.cap.target && position === 'bottom') {
        const band = captionBandRect(brand, 'bottom');
        const seen = (c) => projectBox(c, boxToStage(geo, s.cap.target));
        if (overlaps(seen(cam), band)) {
          // A wide shot moves the whole screen up just enough; a close-up frames the target above the caption.
          const lift = seen(cam).y + seen(cam).height + (brand.layout?.targetPadding ?? 40) - band.y;
          const low = mode === 'wide' ? clampCam({ ...cam, cy: cam.cy + lift / cam.z }, geo, true) : cameraFor(brand, geo, s.cap.target, { ...opts, low: true });
          const b = seen(low);
          const inFrame = b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= RULES.width + 0.5 && b.y + b.height <= RULES.height + 0.5;
          if (inFrame && !overlaps(b, band)) cam = low;
        }
      }
      return cam;
    };
    const cam = frameFor(camOpts.mode);
    // The same screen whole: where the step opens when the camera closes in on a new place.
    const overview = frameFor('wide');
    // Rings: one per element in use; consecutive actions on one element merge.
    // After a read-first lead, the ring of the step's first action shows
    // during the lead: the viewer sees where to look before the cursor goes
    // there. Only when the frozen frame already shows the element where its
    // box says: not after a scroll, a page change or a loading cut. A ring on
    // a result (focus) waits for the result, then stays to the step's end.
    const rings = [];
    // Only when the pause opens the step: a pause held once the pointer has
    // arrived (beside a focus, a park, or on the element itself) keeps the
    // ring the pointer is at, and the next ring starts as the pointer sets off.
    // guide: the pointer is meant to come to the ring (not a focus with
    // rest: false). compact: a ring measured on words.
    const first = s.cap.actions.find((a) => a.type !== 'focus');
    const early = first && s.lead > 0 && s.leadOpens && ['click', 'type', 'hover'].includes(first.type) && !cuts.some(([x]) => x >= s.srcStart && x < first.start);
    for (const a of s.cap.actions) {
      if (!a.box || !['click', 'type', 'hover', 'focus'].includes(a.type)) continue;
      if (a.type === 'focus' && !a.ring) continue;
      // ring: false on the step: its clicks and typing get no ring (a ringed focus still does).
      if (s.sb.ring === false && a.type !== 'focus') continue;
      const box = a.boxEnd ?? a.box; // typing can reflow the field: ring its final box
      let from = outputAt(base, a.start);
      if (a === first && early) from = Math.min(from, F(s.outStart + Math.min(s.lead / 2, 0.6)));
      const endSrc = a.end ?? s.cap.end;
      const to = a.type === 'focus'
        ? Math.min(F(s.outEnd), cutOut(a.start))
        : Math.min(outputAt(base, endSrc) + F(0.35), cutOut(endSrc), F(s.outEnd));
      // The moment the action lands: the ring pulses until then.
      const hit = a.type === 'click' ? outputAt(base, a.t) : a.type === 'type' ? outputAt(base, a.keys?.[0] ?? a.start) : null;
      const guide = a.rest !== false;
      const compact = Boolean(a.measured);
      const prev = rings.at(-1);
      if (prev && JSON.stringify(prev.box) === JSON.stringify(box) && from - prev.to < F(0.6)) {
        prev.to = Math.max(prev.to, to);
        prev.hit ??= hit; // a hover, then a click on the same element: pulse until the click
        prev.guide ||= guide;
        prev.compact ||= compact;
      } else rings.push({ box, from, to, hit, guide, compact });
    }
    // The step's label (the element's name, or where a value comes from) goes on its last ring.
    const label = tx.label(s.sb);
    if (label && rings.length) rings.at(-1).label = label;
    // Where a click or an address loads another view.
    const navAt = (a) => {
      if (a.type === 'goto') return outputAt(base, a.start);
      if (a.type !== 'click') return null;
      // Timelines captured before click recorded nav: a loading cut right after the click.
      const cut = cuts.find(([x]) => x >= a.t && x - a.t < 1.5);
      if (!a.nav && !cut) return null;
      return cut ? outputAt(base, cut[0]) : outputAt(base, a.t) + F(0.3);
    };
    const nav = s.cap.actions.map(navAt).find((f) => f != null) ?? null;
    return {
      id: s.sb.id,
      chapter: ci,
      from: F(s.outStart),
      to: F(s.outEnd),
      caption: s.caption,
      captionPosition: position,
      cam,
      overview,
      nav,
      target: s.cap.target,
      rings,
      clicks: s.cap.actions.filter((a) => a.type === 'click').map((a) => ({ f: outputAt(base, a.t), x: a.at[0], y: a.at[1] })),
      // A finger's swipe on a phone: from, to (output frames), and its path in screen CSS px.
      swipes: s.cap.actions.filter((a) => a.type === 'scroll' && a.swipe).flatMap((a) => a.swipe.map((w) => ({ from: outputAt(base, w.start), to: outputAt(base, w.end), a: { x: w.from[0], y: w.from[1] }, b: { x: w.to[0], y: w.to[1] } }))),
      keys: s.cap.actions.filter((a) => a.type === 'type').flatMap((a) => a.keys.map((k) => outputAt(base, k))),
      shortcuts: (s.cap.shortcuts ?? []).map((k) => ({ f: outputAt(base, k.t), keys: k.keys })),
      hold: s.hold,
      lead: s.lead,
      leadFrom: F(s.leadOut),
      natural: s.natural,
      targetSeconds: s.sb.target_s,
    };
  });

  // Captions: blocks with frames and one position each.
  const captions = blocks
    .filter((b) => b.text)
    .map((b) => {
      const st = b.steps.map((s) => steps.find((p) => p.id === s.sb.id));
      return { text: b.text, read: b.read, ...(b.prefix ? { prefix: b.prefix } : {}), from: st[0].from, to: st.at(-1).to, chapter: st[0].chapter, position: st.some((p) => p.captionPosition === 'top') ? 'top' : 'bottom' };
    });

  // Camera keys: wide behind each chapter card, then each step's framing.
  /** @type {{f: number, cam: {z: number, cx: number, cy: number}, snap?: boolean, duration?: number, step?: string}[]} */
  const keys = [{ f: 0, cam: WIDE, snap: true }];
  for (const c of outChapters) {
    const card = cards.find((k) => k.kind === 'chapter' && k.index === c.index);
    if (card) keys.push({ f: Math.round((card.from + card.to) / 2), cam: WIDE, snap: true });
  }
  // One emphasis per element: a ring on the whole screen, or a zoom, then
  // the ring. A step that zooms goes straight in, and its rings wait until
  // the camera has arrived. The camera stays zoomed only when the next
  // target lies inside the current close-up; between two places not in one
  // close-up it goes through the whole screen instead of panning zoomed in,
  // and it pulls back to the whole screen as a click or an address loads
  // another view.
  const zoomed = (c) => c.z > 1.05;
  const sameCam = (a, b) => a && Math.abs(a.z - b.z) < 0.01 && Math.hypot(a.cx - b.cx, a.cy - b.cy) < 4;
  const inView = (c, target) => {
    const v = viewOf(c);
    const b = boxToStage(geo, target);
    return b.x >= v.x - 1 && b.y >= v.y - 1 && b.x + b.width <= v.x + v.w + 1 && b.y + b.height <= v.y + v.h + 1;
  };
  let last = WIDE;
  let prev = null;
  const move = (f, cam, extra) => {
    if (!sameCam(last, cam)) keys.push({ f, cam, duration: camDuration, ...extra });
    last = cam;
  };
  for (const s of steps) {
    const chapterStart = !prev || prev.chapter !== s.chapter;
    if (chapterStart && cards.some((k) => k.kind === 'chapter' && k.index === s.chapter)) last = WIDE;
    const sameArea = prev && !chapterStart && prev.nav == null && s.target && inView(last, s.target);
    let zoomAt = s.from;
    if (zoomed(last) && zoomed(s.cam) && !sameCam(last, s.cam) && !sameArea) {
      move(s.from, s.overview, { step: s.id });
      zoomAt = s.from + F(camDuration);
    }
    // Already inside the close-up: the camera stays where it is, no pan zoomed in.
    const stays = sameArea && zoomed(last) && zoomed(s.cam);
    const zoomsIn = !stays && zoomed(s.cam) && !sameCam(last, s.cam);
    if (!stays) move(zoomAt, s.cam, { step: s.id });
    if (zoomsIn) {
      // Zoom, then the ring: no ring on the whole screen that the zoom then moves.
      const arrived = zoomAt + F(camDuration * 0.6);
      for (const r of s.rings) {
        if (r.from >= arrived) continue;
        r.from = Math.max(r.from, Math.min(arrived, (r.hit ?? r.to) - F(0.3)));
      }
      // Its first ring opens its own spotlight, after the zoom.
      if (s.rings[0]) s.rings[0].afterZoom = true;
    }
    // Never zoomed in across a change of view: the new view shows whole.
    if (s.nav != null && s.nav < s.to && zoomed(last)) move(s.nav, WIDE, { nav: true, step: s.id });
    prev = s;
  }

  // Highlight runs: rings of one chapter less than 2 s apart share one
  // spotlight, which glides from element to element instead of dimming and
  // undimming the screen at every step. A loading cut between two rings
  // ends the run: the new page gets its own entrance. So does the first ring
  // of a step that zooms in: no spotlight on the element before during the zoom.
  const cutFrames = cuts.map(([a]) => outputAt(base, a));
  const highlights = [];
  let runChapter = -1;
  for (const { r, chapter } of steps.flatMap((s) => s.rings.map((r) => ({ r, chapter: s.chapter }))).sort((a, b) => a.r.from - b.r.from)) {
    const run = highlights.at(-1);
    const last = run?.rings.at(-1);
    const joined = run && chapter === runChapter && r.from - run.to < F(2) && !cutFrames.some((c) => c > last.from && c <= r.from) && !r.afterZoom;
    if (joined) {
      run.rings.push(r);
      run.to = Math.max(run.to, r.to);
    } else highlights.push({ from: r.from, to: r.to, rings: [r] });
    runChapter = chapter;
  }
  return {
    ...base,
    cards,
    chapters: outChapters,
    steps,
    captions,
    highlights,
    cameraKeys: keys.sort((a, b) => a.f - b.f),
    clicks: steps.flatMap((s) => s.clicks),
    swipes: steps.flatMap((s) => s.swipes),
    keys: steps.flatMap((s) => s.keys),
    shortcuts: steps.flatMap((s) => s.shortcuts),
  };
}

/**
 * Rings the pointer never comes near while they show: the eye follows the
 * pointer, so a ring it does not reach is easy to miss. Distances in screen
 * CSS px from the pointer's tip to the ringed box; rings without guide
 * (a focus with rest: false) are exempt. Returns [{ step, ring, distance }].
 */
export function ringsAwayFromCursor(plan, near = RULES.cursorNear) {
  const away = [];
  for (const s of plan.steps) {
    for (const [i, r] of s.rings.entries()) {
      if (!r.guide) continue;
      let best = Infinity;
      // Only while the spotlight is on this ring: the next one takes over when it starts.
      const end = Math.min(r.to, s.rings[i + 1]?.from ?? Infinity);
      for (let f = r.from; f < end && best > near; f++) {
        const p = cursorAt(plan, sourceAt(plan, f));
        if (!p) continue;
        const dx = Math.max(r.box.x - p.x, 0, p.x - r.box.x - r.box.width);
        const dy = Math.max(r.box.y - p.y, 0, p.y - r.box.y - r.box.height);
        best = Math.min(best, Math.hypot(dx, dy));
      }
      if (best > near) away.push({ step: s.id, ring: r, distance: best });
    }
  }
  return away;
}

// ---------------------------------------------------------------- outputs

const stamp = (sec, sep = ',') => {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms % 1000).padStart(3, '0')}`;
};

export function toSrt(plan) {
  return plan.captions
    .map((c, i) => `${i + 1}\n${stamp(c.from / plan.fps)} --> ${stamp(c.to / plan.fps)}\n${parseEmphasis(c.text).map((p) => (p.bold ? `<b>${p.text}</b>` : p.text)).join('')}\n`)
    .join('\n');
}

/**
 * YouTube-style chapter list: chapter 1 starts at 0:00 and takes in the intro
 * card, since YouTube ignores a list with any chapter under 10 s.
 */
export function toChapters(plan) {
  const mmss = (f) => {
    const s = Math.round(f / plan.fps);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  return plan.chapters.map((c, i) => `${i ? mmss(c.from) : '0:00'} ${c.title}`).join('\n') + '\n';
}
