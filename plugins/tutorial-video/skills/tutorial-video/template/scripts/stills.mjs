// Renders a still at each step's key frame and each card, then a labelled
// contact sheet. Look at out/contact-sheet.jpg before the full render.
// Each shortcut gets a still too, so key badges are reviewed.
// Flags: --lang=xx, --clicks (also one still just after each click).
import fs from 'node:fs';
import path from 'node:path';
import { flag, fontFile, licenseArgs, load, run, seconds } from './lib.mjs';

const lang = flag('lang');
const { plan, brand } = load(lang);
if (!plan) throw new Error('No capture/timeline.json yet: run the capture first.');
const { fps } = plan;
const shots = [];
// An outro checklist is sampled once every item is ticked.
for (const c of plan.cards) shots.push({ f: c.items?.length ? c.to - Math.round(0.5 * fps) : Math.round(c.from + (c.to - c.from) * 0.6), label: `${c.kind}${c.kind === 'chapter' ? ` ${c.index + 1}` : ''}` });
for (const s of plan.steps) {
  // Key frame: the moment the step's action lands (cursor on the element,
  // ring on); else once the read-first lead and the camera have settled.
  // Late in a short step either way.
  const hit = s.rings.find((r) => r.hit !== null)?.hit;
  const settled = s.from + Math.round((Math.max(s.lead, plan.cameraDuration) + 0.3) * fps);
  const f = Math.min(hit ?? settled, s.to - Math.round(0.3 * fps));
  shots.push({ f, label: s.id });
  // A ringed result (a focus ring) gets its own still, inside the ring.
  for (const r of s.rings) if (r.hit === null && r.from > f) shots.push({ f: Math.min(r.from + Math.round(0.8 * fps), r.to - 1), label: `${s.id} result` });
  for (const k of s.shortcuts) shots.push({ f: k.f + Math.round(0.3 * fps), label: `${s.id} keys` });
  if (flag('clicks')) for (const c of s.clicks) shots.push({ f: c.f + 6, label: `${s.id} click` });
}
shots.sort((a, b) => a.f - b.f);
// Remotion refuses a frame listed twice: merge shots that land on one frame.
for (let i = shots.length - 1; i > 0; i--) if (shots[i].f === shots[i - 1].f) shots.splice(i - 1, 2, { f: shots[i].f, label: `${shots[i - 1].label} + ${shots[i].label}` });

const dir = 'out/stills';
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
run('npx', ['remotion', 'render', 'Tutorial', dir, `--frames=${shots.map((s) => s.f).join(',')}`, '--image-format=jpeg', '--jpeg-quality=92', `--props=${JSON.stringify({ lang: lang ?? load().storyboard.lang })}`, '--log=warn', ...licenseArgs()]);

const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/.test(f)).sort((a, b) => parseInt(a.match(/(\d+)\.\w+$/)[1]) - parseInt(b.match(/(\d+)\.\w+$/)[1]));
if (files.length !== shots.length) throw new Error(`Expected ${shots.length} stills, found ${files.length} in ${dir}`);
const args = [];
files.forEach((f, i) => args.push('-label', `${shots[i].label}  ${seconds(shots[i].f, fps)} s  (frame ${shots[i].f})`, path.join(dir, f)));
// Labels use the brand font: ImageMagick may know no system font.
const font = brand.font.files[0] ? ['-font', fontFile(brand.font.files[0])] : [];
run('magick', ['montage', ...font, ...args, ...(plan.format === 'portrait' ? ['-tile', '6x', '-geometry', '300x533+10+10'] : ['-tile', '3x', '-geometry', '800x450+10+10']), '-pointsize', '22', '-background', '#202124', '-fill', '#ffffff', 'out/contact-sheet.jpg']);
console.log(`${files.length} stills in ${dir}/, contact sheet: out/contact-sheet.jpg`);
