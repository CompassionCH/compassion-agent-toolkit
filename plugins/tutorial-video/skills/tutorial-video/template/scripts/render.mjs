// The full render: checks first, then the MP4 (H.264, AAC), the .srt and the
// chapter list next to it, then the probe. Flags: --lang=xx, --force (render
// despite check errors).
import fs from 'node:fs';
import { toChapters, toSrt } from '../src/plan.js';
import { flag, licenseArgs, load, outName, run } from './lib.mjs';

const lang = flag('lang');
const langArgs = lang ? [`--lang=${lang}`] : [];
const { storyboard, plan } = load(lang);
if (!plan) throw new Error('No capture/timeline.json yet: run the capture first.');
try {
  run('node', ['scripts/check.mjs', ...langArgs]);
} catch {
  if (!flag('force')) throw new Error('Quality checks failed: fix them, or pass --force to render anyway.');
}
const base = outName(storyboard, lang);
fs.mkdirSync('out', { recursive: true });
run('npx', ['remotion', 'render', 'Tutorial', `${base}.mp4`, `--props=${JSON.stringify({ lang: lang ?? storyboard.lang })}`, '--codec=h264', '--audio-codec=aac', '--log=warn', ...licenseArgs()]);
fs.writeFileSync(`${base}.srt`, toSrt(plan));
fs.writeFileSync(`${base}.chapters.txt`, toChapters(plan));
console.log(`Wrote ${base}.mp4, ${base}.srt, ${base}.chapters.txt`);
run('node', ['scripts/probe.mjs', `--file=${base}.mp4`, ...langArgs]);
