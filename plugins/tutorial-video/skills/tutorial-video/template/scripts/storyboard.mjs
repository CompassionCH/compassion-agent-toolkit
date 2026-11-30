// The storyboard as a table for the human to approve before any capture:
// chapters, steps, captions, planned seconds and what each caption needs.
// Writes out/storyboard.md. Flag: --lang=xx.
import fs from 'node:fs';
import { readingTime, RULES, texts } from '../src/plan.js';
import { flag, load } from './lib.mjs';

const lang = flag('lang');
const { storyboard, brand } = load(lang);
const tx = texts(storyboard, lang);
const timing = { intro: 3.2, chapterCard: 1.6, outro: 3.4, ...(brand.timing ?? {}) };
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|');
const lines = [`# ${cell(storyboard.title)}`, '', `Language ${tx.lang}, keyboard shortcuts shown for ${storyboard.keyboard ?? 'mac'}. A step lasts the longer of its planned time and the time its caption needs (${RULES.captionBase} s + 1 s per ${RULES.wordsPerSecond} words).`, ''];
lines.push(`**Intro card** (${timing.intro} s): ${cell(tx.intro.title)} · ${cell(tx.intro.subtitle)}`, '');
let total = timing.intro + timing.outro;
storyboard.chapters.forEach((c, i) => {
  let chapter = timing.chapterCard;
  const rows = c.steps.map((s) => {
    const cap = tx.caption(s);
    const need = readingTime(cap);
    chapter += Math.max(need, s.target_s ?? 0);
    return `| ${cell(s.id)} | ${cell(cap)} | ${s.target_s ?? '–'} | ${need.toFixed(1)} | ${s.camera ?? 'target'}${s.zoom ? ` ×${s.zoom}` : ''} |`;
  });
  total += chapter;
  lines.push(`## ${String(i + 1).padStart(2, '0')} ${cell(tx.chapter(c))} (about ${chapter.toFixed(0)} s, card included)`, '', '| Step | Caption | Planned s | Caption needs s | Camera |', '|---|---|---|---|---|', ...rows, '');
});
lines.push(`**Outro card** (${timing.outro} s): ${cell(tx.outro.title)} · ${cell(tx.outro.subtitle)}`, '', `**About ${total.toFixed(0)} s in all.** Chapters of ${RULES.chapterMin}–${RULES.chapterMax} s keep the pace.`, '');
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/storyboard.md', lines.join('\n'));
console.log(lines.join('\n'));
