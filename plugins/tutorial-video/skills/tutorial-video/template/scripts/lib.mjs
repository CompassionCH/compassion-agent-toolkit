// Shared by the scripts: the same plan the composition renders.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { buildPlan } from '../src/plan.js';

export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

export function load(lang) {
  const storyboard = readJson('storyboard.json');
  const brand = readJson('brand.json');
  const timeline = fs.existsSync('capture/timeline.json') ? readJson('capture/timeline.json') : null;
  const voice = fs.existsSync('voice.json') ? (readJson('voice.json')[lang ?? storyboard.lang] ?? {}) : {};
  const plan = timeline ? buildPlan({ storyboard, timeline, brand, lang, voice }) : null;
  return { storyboard, brand, timeline, plan, voice, lang: lang ?? storyboard.lang };
}

/** --lang=pl and similar flags. */
export function flag(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : process.argv.includes(`--${name}`) ? true : fallback;
}

/**
 * Remotion's licence key from REMOTION_LICENSE_KEY. The CLI takes only paid
 * keys (rm_sec_…); under the Free License pass nothing.
 */
export const licenseArgs = () => (process.env.REMOTION_LICENSE_KEY?.startsWith('rm_sec_') ? [`--license-key=${process.env.REMOTION_LICENSE_KEY}`] : []);

export const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });
export const capture = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

export const seconds = (frames, fps) => (frames / fps).toFixed(2);
/** A font file on disk: its path outside the project, or its file in public/. */
export const fontFile = (f) => (f.path ? f.path : `public/${f.url}`);

export const outName = (storyboard, lang) => `out/${(storyboard.slug ?? 'tutorial')}${lang && lang !== storyboard.lang ? `.${lang}` : ''}`;
