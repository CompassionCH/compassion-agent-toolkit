// Prepares the fonts brand.json names.
// - A file with "url" lives in public/. The template's default, Inter (SIL OFL
//   1.1), is copied there from the pinned @fontsource-variable/inter package.
// - A file with "path" stays where it is, outside the project: a licensed brand
//   font is never copied or committed. Its folder is linked as
//   public/fonts/external/<n> (ignored by git); Remotion's bundle forwards the
//   link, and its server follows a linked folder, never a linked file.
import fs from 'node:fs';
import path from 'node:path';
import { fontDirs } from '../src/plan.js';
import { readJson } from './lib.mjs';

const brand = readJson('brand.json');
const files = brand.font.files;
fs.mkdirSync('public/fonts', { recursive: true });

const inter = 'node_modules/@fontsource-variable/inter';
const wantsInter = files.some((f) => f.url?.startsWith('fonts/inter-'));
if (wantsInter) {
  for (const f of files.filter((x) => x.url?.startsWith('fonts/inter-'))) fs.copyFileSync(`${inter}/files/${path.basename(f.url)}`, `public/${f.url}`);
  fs.copyFileSync(`${inter}/LICENSE`, 'public/fonts/Inter-LICENSE.txt');
  console.log('Copied Inter into public/fonts');
}

const ext = 'public/fonts/external';
fs.rmSync(ext, { recursive: true, force: true });
for (const f of files.filter((x) => x.path)) if (!fs.existsSync(f.path)) throw new Error(`Font file not found: ${path.resolve(f.path)}`);
const dirs = fontDirs(brand);
const root = path.resolve('.');
for (const dir of dirs) {
  const abs = path.resolve(dir || '.');
  if (abs === root || abs.startsWith(root + path.sep)) throw new Error(`Brand font folder ${abs} is inside the project: keep licensed fonts in a folder outside it and list them by path`);
}
if (dirs.length) {
  fs.mkdirSync(ext, { recursive: true });
  dirs.forEach((dir, i) => fs.symlinkSync(path.resolve(dir), path.join(ext, String(i)), 'dir'));
  console.log(`Linked ${dirs.length} brand font folder(s) as ${ext}/<n> (nothing copied)`);
}
