// The voice-over: a recording script, then the recordings made ready for the
// video. Flags: --lang=xx (default: the storyboard's language).
//
// 1. Run it: out/voice-script.<lang>.md lists one line per caption, with the
//    file name to record it into: voice/<lang>/<id>.wav (or .m4a, .mp3,
//    .flac, .ogg).
// 2. Record the lines, then run it again: each recording is trimmed of its
//    silence at both ends, levelled for speech (-16 LUFS, peaks under -2 dB)
//    into public/voice/<lang>/<id>.wav, and its length goes into voice.json,
//    which the plan reads: each step lasts as long as its line is spoken.
import fs from 'node:fs';
import path from 'node:path';
import { paceOf, readingTime, voiceLines } from '../src/plan.js';
import { capture, flag, readJson, run } from './lib.mjs';

const storyboard = readJson('storyboard.json');
const lang = flag('lang', storyboard.lang);
const pace = paceOf(storyboard);
const lines = voiceLines(storyboard, lang);
const ids = new Set(lines.map((l) => l.id));
const src = `voice/${lang}`;
const out = `public/voice/${lang}`;
fs.mkdirSync(src, { recursive: true });
fs.mkdirSync(out, { recursive: true });

const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05';
const chain = `${trim},areverse,${trim.replace('0.05', '0.15')},areverse,loudnorm=I=-16:TP=-2:LRA=11`;
const seconds = {};
const unknown = [];
for (const file of fs.readdirSync(src).filter((f) => /\.(wav|m4a|mp3|flac|ogg)$/i.test(f))) {
  const id = path.parse(file).name;
  if (!ids.has(id)) {
    unknown.push(file);
    continue;
  }
  const from = path.join(src, file);
  const to = path.join(out, `${id}.wav`);
  if (!fs.existsSync(to) || fs.statSync(to).mtimeMs < fs.statSync(from).mtimeMs) {
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', from, '-af', chain, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', to]);
  }
  seconds[id] = Math.round(Number(capture('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', to])) * 100) / 100;
}
// A recording removed since the last run: drop its prepared file.
for (const f of fs.readdirSync(out)) if (!(path.parse(f).name in seconds)) fs.rmSync(path.join(out, f));

const all = fs.existsSync('voice.json') ? readJson('voice.json') : {};
if (Object.keys(seconds).length) all[lang] = seconds;
else delete all[lang];
fs.writeFileSync('voice.json', `${JSON.stringify(all, null, 2)}\n`);

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\*\*/g, '').replace(/\s*\n\s*/g, ' ');
const rows = lines.map((l, i) => {
  const said = seconds[l.id];
  return `| ${i + 1} | \`${src}/${l.id}.wav\` | ${l.full !== l.text ? '… ' : ''}${cell(l.text)} | ${readingTime(l.text, pace).toFixed(1)} | ${said ? `${said.toFixed(1)} s` : '–'} |`;
});
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync(
  `out/voice-script.${lang}.md`,
  [
    `# Voice-over: ${cell(storyboard.title)} (${lang})`,
    '',
    `Record each line into its own file, named as below, in \`${path.resolve(src)}\`. Say the line as written, calmly, in a quiet room, the microphone at the same distance each time. Silence before and after is trimmed. A line starting with … continues the caption before it: say only its words. The video waits for each line: a slower reading only makes the step longer.`,
    '',
    '| # | File | Line | Caption s | Recorded |',
    '|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n'),
);
console.log(`Wrote out/voice-script.${lang}.md: ${lines.length} lines, ${Object.keys(seconds).length} recorded.`);
if (unknown.length) console.warn(`WARN [voice] no caption line for ${unknown.join(', ')}: rename to a line's id`);
