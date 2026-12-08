// The storyboard as a table for the human to approve before any capture:
// chapters, steps, captions, planned seconds and what each caption needs.
// Writes out/storyboard.md. Flag: --lang=xx.
import fs from 'node:fs';
import { outroTime, paceOf, readingTime, RULES, texts } from '../src/plan.js';
import { flag, load } from './lib.mjs';

const lang = flag('lang');
const { storyboard, brand } = load(lang);
const tx = texts(storyboard, lang);
const pace = paceOf(storyboard);
const timing = { intro: 3.2, chapterCard: 1.6, outro: 3.4, ...(brand.timing ?? {}) };
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, '<br>');
const lines = [`# ${cell(storyboard.title)}`, '', `Language ${tx.lang}, keyboard shortcuts shown for ${storyboard.keyboard ?? 'mac'}. Pace: **${pace.name}**${pace.name === 'relaxed' ? ' (beginners and non-technical viewers: each caption is read before its action starts)' : ' (viewers who know the app)'}. Planned seconds are an estimate for review: the video gives each step the time its capture takes${pace.readFirst ? ', after a read-first pause for half its reading time (at most ' + pace.readFirstMax + ' s) when it acts' : ''}, held until its caption is read (${pace.captionBase} s + 1 s per ${pace.wordsPerSecond} words). An orientation step says what the screen shows and acts on nothing: the spotlight and the pointer go to what it names, with no read-first pause.`, ''];
lines.push(`**Intro card** (${timing.intro} s): ${cell(tx.intro.title)} · ${cell(tx.intro.subtitle)}`, '');
const outro = outroTime(tx.outro, pace, timing.outro);
let total = timing.intro + outro;
storyboard.chapters.forEach((c, i) => {
  let chapter = timing.chapterCard;
  let prevCap = null;
  const rows = c.steps.map((s) => {
    const cap = tx.caption(s);
    const need = readingTime(cap, pace);
    // A step framed on a target usually acts: count its read-first pause.
    // An orientation step acts on nothing, so it has none.
    const lead = cap && cap !== prevCap && s.camera !== 'wide' && s.kind !== 'orientation' ? Math.min(pace.readFirstMax, pace.readFirst * need) : 0;
    prevCap = cap;
    chapter += Math.max(need, (s.target_s ?? 0) + lead);
    // The ring's label is on screen too: the human approves its words with the caption.
    const label = tx.label(s);
    return `| ${cell(s.id)} | ${s.kind ?? 'action'} | ${s.continues ? '… ' : ''}${cell(cap)}${label ? `<br>Ring label: «${cell(label)}»` : ''} | ${s.target_s ?? '–'} | ${need.toFixed(1)} | ${s.camera ?? (s.zoom != null ? 'target' : 'wide')}${s.zoom ? ` ×${s.zoom}` : ''} |`;
  });
  total += chapter;
  lines.push(`## ${String(i + 1).padStart(2, '0')} ${cell(tx.chapter(c))} (about ${chapter.toFixed(0)} s, card included)`, '', '| Step | Kind | Caption | Planned s | Caption needs s | Camera |', '|---|---|---|---|---|---|', ...rows, '');
});
lines.push(`**Outro card** (${+outro.toFixed(1)} s): ${cell(tx.outro.title)} · ${cell(tx.outro.subtitle)}`, '');
if (tx.outro.items?.length) lines.push('Checklist on the outro, ticked in turn:', '', ...tx.outro.items.map((it) => `- ${it}`), '');
lines.push(`**About ${total.toFixed(0)} s in all.** Chapters of ${RULES.chapterMin}–${pace.chapterMax} s keep the pace.`, '');
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/storyboard.md', lines.join('\n'));
console.log(lines.join('\n'));
