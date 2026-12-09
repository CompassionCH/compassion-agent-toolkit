// Playwright capture helper: drives the real app with human pacing, records the
// screen at device scale factor 2 and writes capture/timeline.json, which the
// composition reads. Usage: see capture/capture.mjs.
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ACTS, paceOf, phoneViewport } from '../src/plan.js';

// The brisk pace. The storyboard's pace (PACES in src/plan.js) overrides it,
// and startCapture's `pace` option overrides both.
const DEFAULT_PACE = {
  charsPerSecond: 12, // typing speed
  jitter: 0.3, // ± share of each key interval
  leadIn: 0.4, // pause at the start of a step, so the camera moves before the cursor
  beforeClick: 0.15, // dwell on the target before pressing
  afterClick: 0.8, // pause after a click (the composition adds a hold when the pace needs more)
  afterType: 0.5, // pause after the last key
  afterPress: 0.6, // pause after a shortcut
  afterLoad: 0.8, // pause once a page or view has loaded
  keepBeforeCut: 0.25, // seconds of the old screen kept after a navigating click
  moveMin: 0.35, // shortest cursor move, seconds
  moveMax: 0.9, // longest cursor move, seconds
  pxPerSecond: 2200, // cursor speed between the two
  dwell: 0.6, // hover: time on the element
  scroll: 0.9, // seconds of wheeling
};

const sleep = (s) => new Promise((r) => setTimeout(r, Math.max(0, s * 1000)));
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}\n${err.slice(-2000)}`))));
  });
}

function union(boxes) {
  const b = boxes.filter(Boolean);
  if (!b.length) return null;
  const x = Math.min(...b.map((r) => r.x));
  const y = Math.min(...b.map((r) => r.y));
  const r = Math.max(...b.map((q) => q.x + q.width));
  const bot = Math.max(...b.map((q) => q.y + q.height));
  return { x, y, width: r - x, height: bot - y };
}

const roundBox = (b) => b && { x: round(b.x, 1), y: round(b.y, 1), width: round(b.width, 1), height: round(b.height, 1) };

/**
 * Start the browser, open `url` and start recording.
 * @param {object} o
 * @param {string} o.url first screen of the video (recording starts once it has loaded)
 * @param {string} [o.storyboard] storyboard path; every step() id must exist in it
 * @param {{width:number,height:number}} [o.viewport] CSS pixels, 16:9 (with phone: taller than wide)
 * @param {number} [o.scale] device scale factor (2 keeps text sharp at zoom 2; 3 on a phone)
 * @param {boolean|number} [o.phone] a phone: touch, taps and swipes, a portrait video; a number sets the viewport's width (default 390)
 * @param {string[]} [o.hide] CSS selectors hidden in every frame (update notices, cookie banners)
 * @param {(page: import('playwright').Page) => Promise<void>} [o.prepare] runs before recording starts
 */
export async function startCapture(o) {
  const opts = {
    storyboard: 'storyboard.json',
    viewport: { width: 1920, height: 1080 },
    scale: 2,
    quality: 92,
    hide: [],
    headless: true,
    out: 'capture',
    video: 'public/capture/screen.mp4',
    ...o,
  };
  // A phone: the viewport fills the portrait stage.
  const touch = !!opts.phone;
  if (touch) {
    const brand = JSON.parse(await fs.readFile(opts.brand ?? 'brand.json', 'utf8').catch(() => '{}'));
    if (!o.viewport) opts.viewport = phoneViewport(brand, typeof opts.phone === 'number' ? opts.phone : 390);
    if (!o.scale) opts.scale = 3;
  }
  // The video encoder (libx264, yuv420p) refuses an odd size: fail now, not after the whole capture.
  const odd = ['width', 'height'].filter((k) => (opts.viewport[k] * opts.scale) % 2);
  if (odd.length) throw new Error(`The video would be ${opts.viewport.width * opts.scale}×${opts.viewport.height * opts.scale} px, odd in ${odd.join(' and ')}: the encoder refuses it. Use an even viewport ${odd.join(' and ')} or an even scale.`);
  const storyboard = JSON.parse(await fs.readFile(opts.storyboard, 'utf8'));
  const pace = { ...DEFAULT_PACE, ...paceOf(storyboard).capture, ...(o.pace ?? {}) };
  const known = new Map();
  for (const ch of storyboard.chapters) for (const s of ch.steps) known.set(s.id, { ...s, chapter: ch.id });

  const framesDir = path.join(opts.out, 'frames');
  await fs.rm(framesDir, { recursive: true, force: true });
  await fs.mkdir(framesDir, { recursive: true });
  await fs.mkdir(path.dirname(opts.video), { recursive: true });

  // --force-device-scale-factor makes the screencast deliver device pixels;
  // the context's deviceScaleFactor alone yields CSS-pixel frames.
  const browser = await chromium.launch({
    headless: opts.headless,
    args: [`--force-device-scale-factor=${opts.scale}`, '--hide-scrollbars'],
  });
  const context = await browser.newContext({
    viewport: opts.viewport,
    deviceScaleFactor: opts.scale,
    colorScheme: 'light',
    ...(touch ? { isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent } : {}),
  });
  if (opts.hide.length) {
    const css = `${opts.hide.join(',')}{display:none!important}`;
    await context.addInitScript((rule) => {
      const add = () => {
        const s = document.createElement('style');
        s.textContent = rule;
        (document.head || document.documentElement).append(s);
      };
      if (document.documentElement) add();
      else document.addEventListener('DOMContentLoaded', add);
    }, css);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  if (opts.prepare) await opts.prepare(page);
  await page.goto(opts.url, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => {});

  // Screencast: one JPEG per screen change, stamped with wall-clock seconds.
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const writes = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const file = path.join(framesDir, `${String(frames.length).padStart(6, '0')}.jpg`);
    frames.push({ t: metadata.timestamp, file });
    writes.push(fs.writeFile(file, Buffer.from(data, 'base64')));
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: opts.quality,
    maxWidth: opts.viewport.width * opts.scale,
    maxHeight: opts.viewport.height * opts.scale,
    everyNthFrame: 1,
  });
  const deadline = Date.now() + 10000;
  while (!frames.length) {
    if (Date.now() > deadline) {
      await browser.close();
      throw new Error('The screencast sent no frame in 10 s: check that the start page renders.');
    }
    await sleep(0.02);
  }
  const t0 = frames[0].t;
  const now = () => Date.now() / 1000 - t0;

  let mouse = o.cursorStart ?? { x: opts.viewport.width * 0.62, y: opts.viewport.height * 0.58 };
  await page.mouse.move(mouse.x, mouse.y);
  const steps = [];
  const cuts = [];
  let current = null;
  let lastBox = null;
  let lastLoc = null;

  const need = () => {
    if (!current) throw new Error('Call actions inside cap.step(id, async () => { ... })');
    return current;
  };
  const locate = (target) => (typeof target === 'string' ? page.locator(target) : target);

  async function boxOf(target, text) {
    const loc = locate(target);
    await loc.waitFor({ state: 'visible' });
    // Record a scroll that brings the element into view: the plan must not
    // ring the element on a frame from before it moved.
    const before = await loc.boundingBox();
    const scrolledAt = now();
    await loc.scrollIntoViewIfNeeded();
    let box = await loc.boundingBox();
    // auto: a scroll the helper made to reach the element, not one the capture asked for.
    if (current && before && box && Math.hypot(box.x - before.x, box.y - before.y) > 1) current.actions.push({ type: 'scroll', auto: true, start: round(scrolledAt), end: round(now()) });
    if (!box) throw new Error(`No box for ${loc}`);
    if (text) {
      // Some words inside the element: the box of their first occurrence, as
      // the screen shows them, across tags (a word in a link or in bold) and
      // with runs of white space (a line break in the page source) as one space.
      const rect = await loc.evaluate((el, words) => {
        const want = words.replace(/\s+/g, ' ').trim();
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const at = []; // for each character of `flat`, its text node and offset
        let flat = '';
        while (walker.nextNode()) {
          const node = walker.currentNode;
          for (let i = 0; i < node.textContent.length; i++) {
            const ch = /\s/.test(node.textContent[i]) ? ' ' : node.textContent[i];
            if (ch === ' ' && flat.endsWith(' ')) continue;
            flat += ch;
            at.push([node, i]);
          }
        }
        const start = flat.indexOf(want);
        if (!want || start < 0) throw new Error('Could not find the text: ' + words);
        const [n0, o0] = at[start];
        const [n1, o1] = at[start + want.length - 1];
        const range = document.createRange();
        range.setStart(n0, o0);
        range.setEnd(n1, o1 + 1);
        const r = range.getBoundingClientRect();
        const parent = el.getBoundingClientRect();
        return { x: r.x - parent.x, y: r.y - parent.y, width: r.width, height: r.height };
      }, text);
      box = { ...rect, x: box.x + rect.x, y: box.y + rect.y };
    }
    const label = text ?? await loc
      .evaluate((el) => [...new Set([el.getAttribute('aria-label'), el.labels?.[0]?.innerText, /^(submit|button|reset)$/.test(el.type) && el.value, el.innerText, el.getAttribute('placeholder'), el.getAttribute('title')].filter(Boolean).map((t) => t.trim()))].join(' | '))
      .catch(() => '');
    lastLoc = loc;
    return { loc, box, label: label.replace(/\s+/g, ' ').slice(0, 160) };
  }

  async function moveTo(x, y) {
    if (touch) {
      // No pointer on a phone: the finger lands where it taps.
      mouse = { x, y };
      current?.cursor.push([round(now()), round(x, 1), round(y, 1)]);
      return;
    }
    const from = mouse;
    const dist = Math.hypot(x - from.x, y - from.y);
    if (dist < 2) return;
    const dur = Math.min(pace.moveMax, Math.max(pace.moveMin, dist / pace.pxPerSecond + 0.2));
    // A slight arc reads as a hand, a straight line as a robot.
    const nx = -(y - from.y) / dist;
    const ny = (x - from.x) / dist;
    const bow = Math.min(60, dist * 0.06) * (x > from.x ? 1 : -1);
    const start = Date.now() / 1000;
    const n = Math.max(2, Math.round(dur * 60));
    for (let i = 1; i <= n; i++) {
      await sleep(start + (i / n) * dur - Date.now() / 1000);
      const p = ease(i / n);
      const arc = Math.sin(Math.PI * p) * bow;
      const px = from.x + (x - from.x) * p + nx * arc;
      const py = from.y + (y - from.y) * p + ny * arc;
      await page.mouse.move(px, py);
      current?.cursor.push([round(now()), round(px, 1), round(py, 1)]);
    }
    mouse = { x, y };
  }

  function pointIn(box, position) {
    if (position) return { x: box.x + position.x, y: box.y + position.y };
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  // Where the pointer rests beside an element: right of it at mid-height, on
  // empty space rather than over the words the caption names. `rest` names
  // another spot: a position relative to the box, or { target, position }
  // beside another element, such as a large area's first useful item.
  async function restPoint(box, rest) {
    let b = box;
    let position = rest;
    if (rest?.target) {
      b = await locate(rest.target).boundingBox();
      if (!b) throw new Error('Cannot rest the pointer beside an invisible target');
      position = rest.position;
    }
    const p = position ? pointIn(b, position) : { x: b.x + b.width + 24, y: b.y + b.height / 2 };
    const { width: w, height: h } = opts.viewport;
    return { x: Math.min(Math.max(p.x, 15), w - 15), y: Math.min(Math.max(p.y, 15), h - 15) };
  }

  // The first time in a step that the pointer reaches an element (beside it,
  // or on it just before a click or typing), before anything acts: the
  // composition holds the step's read-first pause there, so the pointer has
  // guided the eye before the caption is read and the action lands. A move
  // after a key or a click (to a ring on its result) is not one.
  function arrived() {
    if (current && current.readAt == null && !current.actions.some((a) => ACTS.includes(a.type))) current.readAt = round(now());
  }

  // A real touch swipe that scrolls by delta CSS px, in strokes of at most
  // 60 % of the screen, along the column of box when given. Returns each
  // stroke's path, for the finger the video draws: none when delta is a few px.
  async function swipeBy(delta, box, duration) {
    // A few px: no swipe at all. A touch that hardly moves is read as a tap on whatever is under it.
    if (Math.abs(delta) < 10) return [];
    const { width: w, height: h } = opts.viewport;
    const x = Math.round(Math.min(Math.max(box ? box.x + box.width / 2 : w / 2, w * 0.2), w * 0.8));
    const strokes = Math.max(1, Math.ceil(Math.abs(delta) / (h * 0.6)));
    const swipe = [];
    for (let i = 0; i < strokes; i++) {
      const d = delta / strokes;
      const y0 = Math.round(d > 0 ? h * 0.75 : h * 0.25);
      const start = now();
      // Touch events at 60 Hz, eased: slow at the end, so the page does not fling on.
      const n = Math.max(6, Math.round((duration / strokes) * 60));
      const t0s = Date.now() / 1000;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
      for (let j = 1; j <= n; j++) {
        await sleep(t0s + (j / n) * (duration / strokes) - Date.now() / 1000);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - d * ease(j / n) }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      swipe.push({ start: round(start), end: round(now()), from: [x, y0], to: [x, Math.round(y0 - d)] });
      await sleep(0.15);
    }
    return swipe;
  }

  // On a phone, a fixed bar (a bottom tab bar, a sticky header) can cover the
  // element: the tap would hit the bar. Swipe the element up to the top third
  // first, recorded like scroll(). Returns its new box, or null when clear.
  // When the page cannot scroll far enough (the element sits at its bottom),
  // the bar still covers it: throw, naming the bar, rather than tap the bar.
  async function uncover(loc, p, position) {
    if (!touch || !loc) return null;
    // What covers the point, described (tag#id.class), or null when the element itself is hit.
    const coverAt = (q) => loc.evaluate((el, [x, y]) => {
      const hit = document.elementFromPoint(x, y);
      if (hit && (el === hit || el.contains(hit))) return null;
      if (!hit) return 'nothing (the point is off the page)';
      const cls = typeof hit.className === 'string' ? hit.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).map((c) => `.${c}`).join('') : '';
      return `${hit.tagName.toLowerCase()}${hit.id ? `#${hit.id}` : ''}${cls}`;
    }, [q.x, q.y]).catch(() => null);
    if (!(await coverAt(p))) return null;
    const began = now();
    const box = await loc.boundingBox();
    if (!box) return null;
    const swipe = await swipeBy(box.y - opts.viewport.height / 3, box, pace.scroll);
    if (swipe.length) need().actions.push({ type: 'scroll', start: round(began), end: round(now()), swipe });
    await sleep(0.4);
    const after = await loc.boundingBox();
    if (!after) return null;
    const still = await coverAt(pointIn(after, position));
    if (still) throw new Error(`The element to tap is still covered by ${still} after swiping: the page cannot scroll it clear of the bar. Hide the bar (hide option) or tap another element.`);
    return after;
  }

  // A click with the mouse, or a tap with the finger on a phone.
  async function press(p) {
    if (touch) return page.touchscreen.tap(p.x, p.y);
    await page.mouse.down();
    await sleep(0.06);
    await page.mouse.up();
  }

  async function settle({ navigates, until, cut, clickAt }) {
    if (!navigates && !until) return;
    if (until) {
      const el = locate(until);
      await el.waitFor({ state: 'visible' });
      // An image shows empty until it has loaded: wait for it inside the cut.
      await el.evaluate((n) => (n.tagName === 'IMG' && !n.complete ? n.decode().catch(() => {}) : null)).catch(() => {});
    }
    await page.waitForLoadState('load');
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    await sleep(0.3);
    if (cut !== false) {
      const from = clickAt + pace.keepBeforeCut;
      const to = now();
      if (to > from + 0.05) cuts.push([round(from), round(to)]);
    }
    await sleep(pace.afterLoad);
  }

  const cap = {
    page,
    context,
    browser,
    pace,

    /** One storyboard step. Its caption shows while `fn` runs. */
    async step(id, fn) {
      if (current) throw new Error(`step("${id}") started inside step("${current.id}")`);
      const sb = known.get(id);
      if (!sb) throw new Error(`Step "${id}" is not in ${opts.storyboard}`);
      current = { id, chapter: sb.chapter, caption: sb.caption ?? '', start: round(now()), actions: [], shortcuts: [], cursor: [[round(now()), round(mouse.x, 1), round(mouse.y, 1)]], focus: null };
      await sleep(pace.leadIn);
      await fn(cap);
      current.end = round(now());
      for (const a of current.actions) if (a.end === null) a.end = current.end;
      current.target = roundBox(current.focus ?? union(current.actions.filter((a) => a.type !== 'press' && a.type !== 'focus').map((a) => a.box)));
      for (const a of current.actions) a.box = roundBox(a.box);
      delete current.focus;
      steps.push(current);
      current = null;
    },

    /**
     * Frame the camera on `target` without acting on it. text: some words inside it, measured and ringed compactly.
     * ring: true also highlights it, and the pointer sets off with the ring to rest beside it: the eye follows the pointer.
     * rest: where it rests instead (a position relative to the box, or { target, position } beside another element),
     * or false to leave the pointer where it is: when a click on the element follows at once, or for a notice across
     * the screen that fades in a moment (the pointer stays on the action that caused it).
     */
    async focus(target, { ring = false, text, rest } = {}) {
      const s = need();
      // A list of targets: one box around them all, for a group the viewer knows as one (the filters).
      const targets = Array.isArray(target) ? target : [target];
      const parts = [];
      for (const t of targets) parts.push(await boxOf(t, targets.length > 1 ? undefined : text));
      // Bringing a later part into view can move the earlier ones: measure them all again.
      if (parts.length > 1) for (const [i, t] of targets.entries()) parts[i].box = (await locate(t).boundingBox()) ?? parts[i].box;
      const box = parts.length > 1 ? union(parts.map((p) => p.box)) : parts[0].box;
      const label = parts.map((p) => p.label).filter(Boolean).join(' · ');
      s.focus = s.focus ? union([s.focus, box]) : box;
      s.actions.push({ type: 'focus', ring, start: round(now()), end: null, box, label, ...(ring && rest === false ? { rest } : {}), ...(text ? { measured: true } : {}) });
      lastBox = box;
      if (ring && rest !== false) {
        // On a phone nothing moves: give the ring the time a pointer would take to reach it.
        if (touch) await sleep(pace.dwell);
        else await moveTo(...Object.values(await restPoint(box, rest)));
        arrived();
      }
    },

    /** Rest the pointer beside `target` (or at position, relative to its box), on empty space, without ringing it. */
    async park(target, position) {
      need();
      const box = await locate(target).boundingBox();
      if (!box) throw new Error('Cannot rest the pointer beside an invisible target');
      if (!touch) await moveTo(...Object.values(await restPoint(box, position)));
      arrived();
    },

    async hover(target, { position, dwell = pace.dwell } = {}) {
      if (touch) throw new Error('A phone has no hover: show the element with focus(target, { ring: true }), or tap it');
      const s = need();
      const start = now();
      const { box, label } = await boxOf(target);
      const p = pointIn(box, position);
      await moveTo(p.x, p.y);
      arrived();
      // t: the pointer reached the element; the hover acts from there, so a read-first pause held on arrival is kept.
      const reached = now();
      await sleep(dwell);
      s.actions.push({ type: 'hover', start: round(start), end: round(now()), t: round(reached), box, label });
      lastBox = box;
    },

    /**
     * Click like a person: move, dwell, press.
     * navigates: the click loads a new page; until: a locator that shows the
     * view is ready. Either way the loading time is cut from the video.
     */
    async click(target, { position, navigates = false, until, cut, pause } = {}) {
      const s = need();
      let start = now();
      let { box, label } = await boxOf(target);
      let p = pointIn(box, position);
      const clear = await uncover(lastLoc, p, position);
      // After a swipe the ring starts where the element came to rest, not while the page still slides.
      if (clear) {
        p = pointIn((box = clear), position);
        start = now();
      }
      await moveTo(p.x, p.y);
      arrived();
      await sleep(pace.beforeClick);
      const at = now();
      const nav = navigates ? page.waitForEvent('framenavigated', { predicate: (f) => f === page.mainFrame() }) : null;
      await press(p);
      if (nav) await nav;
      // nav: the click changes the view; the camera shows the new one whole.
      s.actions.push({ type: 'click', start: round(start), end: round(at), t: round(at), at: [round(p.x, 1), round(p.y, 1)], box, label, ...(navigates || until ? { nav: true } : {}) });
      lastBox = box;
      if (navigates || until) await settle({ navigates, until, cut, clickAt: at });
      else await sleep(pause ?? pace.afterClick);
    },

    /**
     * Type at the pace's speed (12 characters a second brisk, 7 relaxed). With a target, click it first.
     * secret: the timeline records dots instead of the text.
     */
    async type(target, text, { secret = false, cps = pace.charsPerSecond, position } = {}) {
      const s = need();
      if (!target) lastLoc = null; // the focused field: keep lastBox, never an earlier element's locator
      let box = lastBox;
      let label = '';
      let start = now();
      if (target) {
        ({ box, label } = await boxOf(target));
        let p = pointIn(box, position);
        const clear = await uncover(lastLoc, p, position);
        // After a swipe the ring starts where the element came to rest, not while the page still slides.
        if (clear) {
          p = pointIn((box = clear), position);
          start = now();
        }
        await moveTo(p.x, p.y);
        arrived();
        await sleep(pace.beforeClick);
        const at = now();
        await press(p);
        s.actions.push({ type: 'click', start: round(start), end: round(at), t: round(at), at: [round(p.x, 1), round(p.y, 1)], box, label });
        await sleep(0.35);
      }
      const keys = [];
      const typeStart = now();
      for (const ch of text) {
        keys.push(round(now()));
        await page.keyboard.type(ch);
        let gap = 1 / cps;
        gap *= 1 + (Math.random() * 2 - 1) * pace.jitter;
        if (ch === ' ' || /[.,!?]/.test(ch)) gap += 0.05;
        await sleep(gap);
      }
      // The field may reflow as text replaces a selection: keep its final box too.
      const boxEnd = lastLoc ? await lastLoc.boundingBox().catch(() => null) : null;
      s.actions.push({ type: 'type', start: round(typeStart), end: round(now()), box, boxEnd: roundBox(boxEnd), label, text: secret ? '•'.repeat(text.length) : text, keys });
      lastBox = boxEnd ?? box;
      await sleep(pace.afterType);
    },

    /** Press a shortcut, e.g. 'ControlOrMeta+a' (letters in lower case); the video shows key badges unless show is false. */
    async press(keys, { show = true, pause = pace.afterPress } = {}) {
      const s = need();
      await sleep(0.2);
      const t = now();
      await page.keyboard.press(keys);
      s.actions.push({ type: 'press', start: round(t), end: round(t), t: round(t), keys, box: lastBox, label: keys });
      if (show) s.shortcuts.push({ t: round(t), keys: keys.split('+') });
      await sleep(pause);
    },

    /** Scroll the page with the wheel (on a phone, swipe) until `target` sits near the top third. */
    async scroll(target, { duration = pace.scroll } = {}) {
      const s = need();
      const began = now();
      const loc = locate(target);
      await loc.waitFor({ state: 'attached' });
      const box = await loc.boundingBox();
      const delta = box ? box.y - opts.viewport.height / 3 : 0;
      if (touch) {
        const swipe = await swipeBy(delta, box, duration);
        if (!swipe.length) return; // already in place: no swipe, nothing to record
        s.actions.push({ type: 'scroll', start: round(began), end: round(now()), swipe });
        await sleep(0.4);
        return;
      }
      // The wheel scrolls whatever is under the pointer: bring it over the
      // target's column first, so a panel that scrolls on its own (an Odoo
      // form, a sidebar) moves rather than the page.
      if (box) {
        const { width: w, height: h } = opts.viewport;
        const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
        await moveTo(clamp(box.x + box.width / 2, w * 0.05, w * 0.95), clamp(box.y + box.height / 2, h * 0.3, h * 0.7));
      }
      const n = Math.max(2, Math.round(duration * 60));
      let done = 0;
      const start = Date.now() / 1000;
      for (let i = 1; i <= n; i++) {
        await sleep(start + (i / n) * duration - Date.now() / 1000);
        const want = delta * ease(i / n);
        await page.mouse.wheel(0, want - done);
        done = want;
      }
      s.actions.push({ type: 'scroll', start: round(began), end: round(now()) });
      await sleep(0.4);
    },

    async wait(seconds) {
      need();
      await sleep(seconds);
    },

    /** Navigate by address; the load is cut from the video. */
    async goto(url) {
      const s = need();
      const at = now();
      await page.goto(url, { waitUntil: 'load' });
      s.actions.push({ type: 'goto', start: round(at), end: round(now()) });
      await settle({ navigates: true, clickAt: at });
    },

    /** Stop recording, encode the video and write the timeline. */
    async finish() {
      if (current) throw new Error(`finish() inside step("${current.id}")`);
      await sleep(0.3);
      await cdp.send('Page.stopScreencast');
      const end = now();
      await Promise.all(writes);
      await browser.close();

      const missing = [...known.keys()].filter((id) => !steps.some((s) => s.id === id));
      if (missing.length) console.warn(`Storyboard steps not captured: ${missing.join(', ')}`);

      // Variable-rate frames to a constant 60 fps video.
      const list = path.join(opts.out, 'frames.ffconcat');
      const lines = ['ffconcat version 1.0'];
      frames.forEach((f, i) => {
        const next = i + 1 < frames.length ? frames[i + 1].t - t0 : end;
        lines.push(`file '${path.relative(opts.out, f.file)}'`, `duration ${Math.max(0.001, next - (f.t - t0)).toFixed(6)}`);
      });
      lines.push(`file '${path.relative(opts.out, frames.at(-1).file)}'`);
      await fs.writeFile(list, lines.join('\n') + '\n');
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=60,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-g', '30', '-movflags', '+faststart', opts.video]);

      const timeline = {
        version: 1,
        capturedAt: new Date().toISOString(),
        app: { url: opts.url, viewport: opts.viewport, deviceScaleFactor: opts.scale, ...(touch ? { touch: true } : {}) },
        video: { file: path.relative('public', opts.video), width: opts.viewport.width * opts.scale, height: opts.viewport.height * opts.scale, fps: 60, duration: round(end) },
        frames: frames.map((f) => round(f.t - t0)),
        cuts,
        steps,
      };
      await fs.writeFile(path.join(opts.out, 'timeline.json'), JSON.stringify(timeline, null, 1) + '\n');
      await fs.rm(framesDir, { recursive: true, force: true });
      await fs.rm(list, { force: true });
      console.log(`Captured ${steps.length} steps, ${frames.length} screen frames, ${end.toFixed(1)} s → ${opts.video}, ${path.join(opts.out, 'timeline.json')}`);
      return timeline;
    },
  };
  return cap;
}
