// Quality rules, checked on the storyboard (before capture) and on the plan
// the composition renders (after capture). Exit 1 on any ERROR.
// Flags: --lang=xx checks that language's captions.
import fs from 'node:fs';
import { boxToStage, cameraAt, captionBandRect, fontUrls, orientationProblems, outputAt, paceOf, PACES, plainText, projectBox, readingTime, ringsAwayFromCursor, RULES, unknownKinds, voiceLines } from '../src/plan.js';
import { flag, load } from './lib.mjs';

const lang = flag('lang');
const errors = [];
const warns = [];
const err = (rule, msg) => errors.push(`ERROR [${rule}] ${msg}`);
const warn = (rule, msg) => warns.push(`WARN  [${rule}] ${msg}`);
const s2 = (n) => n.toFixed(2);
const sb = JSON.parse(fs.readFileSync('storyboard.json', 'utf8'));
if (sb.pace != null && (typeof sb.pace !== 'string' || !Object.hasOwn(PACES, sb.pace))) {
  console.log(`ERROR [pace] the storyboard's pace "${sb.pace}" is unknown: use ${Object.keys(PACES).join(' or ')}`);
  process.exit(1);
}
const { storyboard, brand, timeline, plan, voice } = load(lang);
const pace = paceOf(storyboard);

// ------------------------------------------------------------ storyboard
if (lang && lang !== storyboard.lang && !storyboard.translations?.[lang]) err('captions', `no translations.${lang} in the storyboard: the video would stay in ${storyboard.lang}`);
const ids = new Set();
for (const c of storyboard.chapters) {
  let target = 0;
  for (const s of c.steps) {
    if (ids.has(s.id)) err('storyboard', `step id "${s.id}" is used twice`);
    ids.add(s.id);
    const caption = (lang && lang !== storyboard.lang ? storyboard.translations?.[lang]?.[s.id] : null) ?? s.caption;
    if (!caption) warn('captions', `step "${s.id}" has no caption: keep it short and moving`);
    if (s.target_s && readingTime(caption, pace) > s.target_s + 0.01) warn('captions', `step "${s.id}": its caption needs ${s2(readingTime(caption, pace))} s at the ${pace.name} pace, the storyboard plans ${s.target_s} s`);
    if (caption && /\*\*[^*]*$|^[^*]*\*\*[^*]*$/.test(caption.replace(/\*\*[^*]+\*\*/g, ''))) err('captions', `step "${s.id}": unbalanced ** in "${caption}"`);
    target += s.target_s ?? 0;
  }
  if (target && (target < RULES.chapterMin || target > pace.chapterMax)) warn('pace', `chapter "${c.id}" is planned at ${s2(target)} s; aim for ${RULES.chapterMin}–${pace.chapterMax} s`);
}
for (const m of unknownKinds(storyboard)) err('storyboard', m);
for (const [l, t] of Object.entries(storyboard.translations ?? {})) {
  for (const id of ids) if (!(id in t)) warn('captions', `translation "${l}" has no caption for step "${id}"`);
  for (const s of storyboard.chapters.flatMap((c) => c.steps)) if (s.label && !(`label:${s.id}` in t)) warn('captions', `translation "${l}" has no label:${s.id}: the ring label stays in ${storyboard.lang}`);
  if (storyboard.outro?.items?.length && !('outro.items' in t)) warn('captions', `translation "${l}" has no outro.items: the checklist stays in ${storyboard.lang}`);
}

// ------------------------------------------------------------ brand
// WCAG 2.2 contrast. Colours as sRGB 0–1; the panel's alpha blends in sRGB, as browsers do.
const rgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
};
const over = (fg, a, bg) => fg.map((v, i) => v * a + bg[i] * (1 - a));
const L = (c) => {
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);
const col = brand.colors;
const capOpacity = brand.caption?.opacity ?? 0.94;
const capSize = brand.caption?.size ?? 40;
const capWidth = brand.caption?.width ?? 1320;
// The panel is translucent: judge it over white and over black, keep the worse.
const panelBgs = [over(rgb(col.captionBackground), capOpacity, [1, 1, 1]), over(rgb(col.captionBackground), capOpacity, [0, 0, 0])];
for (const [name, fg] of [['captionText', col.captionText], ['emphasis', col.emphasis], ['captionMuted', col.captionMuted]]) {
  const r = Math.min(...panelBgs.map((bg) => ratio(rgb(fg), bg)));
  if (r < RULES.contrastMin) err('contrast', `${name} on the caption panel is ${s2(r)}:1, needs ${RULES.contrastMin}:1`);
}
for (const [name, fg] of [['cardText', col.cardText], ['cardMuted', col.cardMuted], ['emphasis', col.emphasis]]) {
  const r = Math.min(ratio(rgb(fg), rgb(col.cardBackground)), ratio(rgb(fg), rgb(col.cardBackgroundTo ?? col.cardBackground)));
  if (r < RULES.contrastMin) err('contrast', `${name} on cards is ${s2(r)}:1, needs ${RULES.contrastMin}:1`);
}
// The ring label (30 px, bold) and the checklist's ticks are large text and
// graphics: 3:1 is enough for them. Judged only when the storyboard uses them.
const largeMin = 3;
if (storyboard.chapters.some((c) => c.steps.some((s) => s.label))) {
  const r = ratio(rgb(brand.highlight?.labelText ?? col.captionText), rgb(brand.highlight?.label ?? col.accent));
  if (r < largeMin) err('contrast', `the ring label's text on its pill is ${s2(r)}:1, needs ${largeMin}:1 (highlight.label, highlight.labelText)`);
}
if (storyboard.outro?.items?.length) {
  const r = ratio(rgb(col.cardText), rgb(col.accent));
  if (r < largeMin) err('contrast', `the checklist's tick (cardText on accent) is ${s2(r)}:1, needs ${largeMin}:1`);
}
if (capSize < RULES.captionMinPx) err('captions', `caption size ${capSize} px is below ${RULES.captionMinPx} px`);
const safeX = RULES.width * RULES.safeMargin;
const safeY = RULES.height * RULES.safeMargin;
if ((RULES.width - capWidth) / 2 < safeX) err('safe-area', `caption panel ${capWidth} px wide leaves less than the ${safeX} px side margin`);
const urls = fontUrls(brand);
brand.font.files.forEach((f, i) => {
  if (f.path && !fs.existsSync(f.path)) err('brand', `font file ${f.path} is missing`);
  else if (!fs.existsSync(`public/${urls[i]}`)) err('brand', `public/${urls[i]} is missing: run npm run setup`);
});
const dim = brand.highlight?.dim ?? 0.5;
if (dim < 0 || dim > 0.7) err('brand', `highlight.dim ${dim} is outside 0–0.7: above 0.7 the viewer loses where the element sits on the screen`);
if (brand.logo && !fs.existsSync(`public/${brand.logo.src}`)) err('brand', `logo public/${brand.logo.src} is missing`);
for (const f of ['click.wav', 'key-1.wav', 'key-2.wav', 'key-3.wav']) if (!fs.existsSync(`public/sfx/${f}`)) err('audio', `public/sfx/${f} is missing (npm run setup)`);
// A voice-over is all or nothing: a video that speaks some captions and not others sounds broken.
if (Object.keys(voice).length) {
  const voiceLang = lang ?? storyboard.lang;
  const lines = voiceLines(storyboard, voiceLang);
  const missing = lines.filter((l) => !(l.id in voice)).map((l) => l.id);
  if (missing.length) warn('voice', `${lines.length - missing.length} of ${lines.length} lines recorded in ${voiceLang}; missing: ${missing.join(', ')} (out/voice-script.${voiceLang}.md)`);
  for (const id of Object.keys(voice)) {
    if (!lines.some((l) => l.id === id)) warn('voice', `the recording "${id}" has no caption line any more: re-record or remove it, then npm run voice`);
    else if (!fs.existsSync(`public/voice/${voiceLang}/${id}.wav`)) err('voice', `public/voice/${voiceLang}/${id}.wav is missing: run npm run voice -- --lang=${voiceLang}`);
  }
}

// ------------------------------------------------------------ capture and plan
if (!plan) {
  warns.push('INFO  no capture/timeline.json yet: picture, rhythm and timing checks run after the capture');
} else {
  const { fps } = plan;
  const vp = timeline.app.viewport;
  if (timeline.app.deviceScaleFactor !== RULES.deviceScaleFactor) err('picture', `captured at device scale factor ${timeline.app.deviceScaleFactor}, needs ${RULES.deviceScaleFactor}`);
  if (Math.abs(vp.width / vp.height - 16 / 9) > 0.01) err('picture', `viewport ${vp.width}×${vp.height} is not 16:9`);
  if (timeline.video.width !== vp.width * timeline.app.deviceScaleFactor) err('picture', `video is ${timeline.video.width} px wide, expected ${vp.width * timeline.app.deviceScaleFactor}`);
  if (!fs.existsSync(`public/${timeline.video.file}`)) err('picture', `public/${timeline.video.file} is missing: capture again`);
  const missing = [...ids].filter((id) => !timeline.steps.some((s) => s.id === id));
  if (missing.length) err('capture', `steps not captured: ${missing.join(', ')}`);
  const starts = [...ids].map((id) => timeline.steps.find((s) => s.id === id)).filter(Boolean);
  for (let i = 1; i < starts.length; i++) {
    if (starts[i].start < starts[i - 1].start) err('capture', `step "${starts[i].id}" was captured before "${starts[i - 1].id}": capture the steps in storyboard order`);
  }
  // An orientation step says what the screen shows: it rings what it names and acts on nothing.
  for (const m of orientationProblems(storyboard, timeline)) err('capture', m);

  // Zoom range on every frame; the source stays at or above 1:1 at the deepest zoom.
  let zMin = Infinity;
  let zMax = 0;
  for (let f = 0; f < plan.durationInFrames; f++) {
    const z = cameraAt(plan, f).z;
    zMin = Math.min(zMin, z);
    zMax = Math.max(zMax, z);
  }
  if (zMin < RULES.zoomMin - 1e-6 || zMax > RULES.zoomMax + 1e-6) err('picture', `zoom runs ${s2(zMin)}–${s2(zMax)}, must stay within ${RULES.zoomMin}–${RULES.zoomMax}`);
  const sourcePxPerOutputPx = timeline.video.width / (plan.geo.sw * zMax);
  if (sourcePxPerOutputPx < 0.999) warn('picture', `at zoom ${s2(zMax)} the capture is upscaled ${s2(1 / sourcePxPerOutputPx)}×: text softens`);

  // Targets: whole in frame once the camera settles, clear of the caption.
  const camSettle = Math.round(plan.cameraDuration * fps);
  for (const s of plan.steps) {
    if (!s.target) continue;
    const f = Math.min(s.from + camSettle, s.to - 1);
    const b = projectBox(cameraAt(plan, f), boxToStage(plan.geo, s.target));
    if (b.x < -0.5 || b.y < -0.5 || b.x + b.width > RULES.width + 0.5 || b.y + b.height > RULES.height + 0.5) err('picture', `step "${s.id}": the camera crops its target`);
    const band = captionBandRect(brand, s.captionPosition);
    const hidden = Math.max(0, Math.min(b.y + b.height, band.y + band.height) - Math.max(b.y, band.y)) * Math.max(0, Math.min(b.x + b.width, band.x + band.width) - Math.max(b.x, band.x));
    if (hidden > 0.25 * b.width * b.height) warn('picture', `step "${s.id}": the caption covers ${Math.round((100 * hidden) / (b.width * b.height))} % of the target`);
  }

  // Captions on screen long enough.
  for (const c of plan.captions) {
    const on = (c.to - c.from) / fps;
    // A growing caption needs reading time for its added words only.
    if (on + 1e-6 < readingTime(c.read, pace)) err('captions', `"${plainText(c.read)}" shows ${s2(on)} s, needs ${s2(readingTime(c.read, pace))} s`);
  }

  // Rhythm: a hold after each click before the camera moves.
  const moves = plan.cameraKeys.filter((k) => !k.snap);
  // A pull-back as a click loads another view is exempt: the new view shows whole at once.
  for (const c of plan.clicks) {
    const next = moves.find((k) => k.f > c.f && !k.nav);
    if (next && (next.f - c.f) / fps < pace.holdAfterClick - 1e-6) err('rhythm', `the camera moves ${s2((next.f - c.f) / fps)} s after the click at ${s2(c.f / fps)} s; hold at least ${pace.holdAfterClick} s`);
  }

  // Rhythm: no still stretch over 2 s without a caption.
  const moving = new Uint8Array(plan.durationInFrames);
  for (const t of timeline.frames) {
    const f = outputAt(plan, t);
    if (f < moving.length) moving[f] = 1;
  }
  for (const [t] of plan.cursor) {
    const f = outputAt(plan, t);
    if (f < moving.length) moving[f] = 1;
  }
  for (const k of moves) for (let f = k.f; f < Math.min(moving.length, k.f + camSettle); f++) moving[f] = 1;
  for (const c of plan.cards) for (let f = c.from; f < c.to; f++) moving[f] = 1;
  const captioned = new Uint8Array(plan.durationInFrames);
  for (const c of plan.captions) for (let f = c.from; f < c.to; f++) captioned[f] = 1;
  let run = 0;
  for (let f = 0; f <= moving.length; f++) {
    if (f < moving.length && !moving[f] && !captioned[f]) run++;
    else {
      if (run / fps > RULES.frozenMax) err('rhythm', `${s2(run / fps)} s without motion or caption ending at ${s2(f / fps)} s`);
      run = 0;
    }
  }

  // The pointer guides the eye: it comes to every ring, except a focus with rest: false.
  for (const { step, ring, distance } of ringsAwayFromCursor(plan)) {
    warn('cursor', `step "${step}": the pointer stays ${Math.round(distance)} px from its ringed element (${s2(ring.from / fps)}–${s2(ring.to / fps)} s); let cap.focus rest it beside the element, or pass rest: false for a reason`);
  }

  // Pace and labels.
  for (const c of plan.chapters) {
    const d = (c.to - c.from) / fps;
    if (d < RULES.chapterMin || d > pace.chapterMax) warn('pace', `chapter "${c.id}" runs ${s2(d)} s; aim for ${RULES.chapterMin}–${pace.chapterMax} s at the ${pace.name} pace`);
  }
  for (const s of plan.steps) {
    const sbStep = storyboard.chapters.flatMap((c) => c.steps).find((x) => x.id === s.id);
    if (sbStep?.label && !s.rings.length) warn('labels', `step "${s.id}" has a label but no ring, so the label never shows: ring the element with cap.focus(target, { ring: true }), or move the label to the step that rings it`);
    const ts = timeline.steps.find((x) => x.id === s.id);
    const labels = (ts?.actions ?? []).map((a) => a.label ?? '').join(' | ').toLowerCase();
    for (const m of s.caption.matchAll(/\*\*([^*]+)\*\*/g)) {
      if (!labels.includes(m[1].toLowerCase())) warn('labels', `step "${s.id}": **${m[1]}** is not in the labels it acted on (${labels || 'none'}); check it matches the screen`);
    }
  }
  console.log(`Plan: ${s2(plan.durationInFrames / fps)} s at the ${pace.name} pace, ${plan.chapters.length} chapters, ${plan.steps.length} steps, zoom ${s2(zMin)}–${s2(zMax)}`);
}

for (const l of [...errors, ...warns]) console.log(l);
console.log(errors.length ? `${errors.length} error(s), ${warns.length} warning(s)` : `No errors, ${warns.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
