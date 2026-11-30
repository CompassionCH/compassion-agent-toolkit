import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';
import { brand } from './data';
import { fontUrls } from './plan.js';

// loadFont holds the render until each file has loaded.
const urls = fontUrls(brand);
brand.font.files.forEach((f, i) => {
  loadFont({ family: brand.font.family, url: staticFile(urls[i]), weight: f.weight, style: f.style, unicodeRange: f.unicodeRange });
});

export const fontFamily = `"${brand.font.family}", system-ui, sans-serif`;
