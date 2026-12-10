// After the render: checks the file with ffprobe (codec, size, frame rate,
// duration, audio), measures the audio level and samples frames into
// out/render-sheet.jpg. Look at the sheet. Flags: --file=out/x.mp4, --lang=xx.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { RULES } from '../src/plan.js';
import { capture, flag, fontFile, load, outName, run } from './lib.mjs';

const lang = flag('lang');
const { storyboard, brand, plan, voice } = load(lang);
const file = flag('file', `${outName(storyboard, lang)}.mp4`);
const info = JSON.parse(capture('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', '-count_frames', file]));
const v = info.streams.find((s) => s.codec_type === 'video');
const a = info.streams.find((s) => s.codec_type === 'audio');
const errors = [];
const expect = (ok, msg) => ok || errors.push(msg);
expect(v?.codec_name === 'h264', `video codec is ${v?.codec_name}, expected h264`);
expect(v?.width === RULES.width && v?.height === RULES.height, `video is ${v?.width}×${v?.height}, expected ${RULES.width}×${RULES.height}`);
expect(v?.r_frame_rate === `${RULES.fps}/1`, `frame rate is ${v?.r_frame_rate}, expected ${RULES.fps}/1`);
expect(v?.pix_fmt === 'yuv420p', `pixel format is ${v?.pix_fmt}, expected yuv420p`);
expect(a?.codec_name === 'aac', `audio codec is ${a?.codec_name ?? 'none'}, expected aac`);
const duration = Number(info.format.duration);
const planned = plan.durationInFrames / plan.fps;
expect(Math.abs(duration - planned) < 0.1, `duration ${duration.toFixed(2)} s, planned ${planned.toFixed(2)} s`);
expect(Number(v?.nb_read_frames) === plan.durationInFrames, `${v?.nb_read_frames} video frames, planned ${plan.durationInFrames}`);

// UI sounds mixed low: audible, peaks well under full scale.
// volumedetect reports on stderr.
const vol = a ? spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr : '';
const maxDb = Number(vol.match(/max_volume: (-?[\d.]+) dB/)?.[1]);
const meanDb = Number(vol.match(/mean_volume: (-?[\d.]+) dB/)?.[1]);
if (a && Number.isNaN(maxDb)) errors.push('could not measure the audio level');
else if (a) {
  // A voice-over is levelled for speech (peaks under -2 dB); UI sounds alone stay at or below -6 dB.
  const ceiling = Object.keys(voice).length ? -1 : -6;
  expect(maxDb <= ceiling, `audio peaks at ${maxDb} dB: mix ${ceiling === -1 ? 'the voice (brand.json sound.voice)' : 'the UI sounds (brand.json sound)'} lower`);
  expect(maxDb >= -45, `audio peaks at ${maxDb} dB: the UI sounds are inaudible`);
}

// Sample frames across the render for a last look.
const dir = 'out/render-frames';
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const n = 12;
const labels = [];
for (let i = 0; i < n; i++) {
  const t = ((i + 0.5) / n) * duration;
  const out = path.join(dir, `${String(i).padStart(2, '0')}.jpg`);
  run('ffmpeg', ['-v', 'error', '-y', '-ss', t.toFixed(3), '-i', file, '-frames:v', '1', '-q:v', '3', out]);
  labels.push('-label', `${t.toFixed(2)} s`, out);
}
const font = brand.font.files[0] ? ['-font', fontFile(brand.font.files[0])] : [];
run('magick', ['montage', ...font, ...labels, '-tile', '4x', '-geometry', '640x360+8+8', '-pointsize', '20', '-background', '#202124', '-fill', '#ffffff', 'out/render-sheet.jpg']);

const summary = {
  file,
  sizeMB: Number((Number(info.format.size) / 1e6).toFixed(1)),
  duration: Number(duration.toFixed(3)),
  video: { codec: v?.codec_name, profile: v?.profile, width: v?.width, height: v?.height, fps: v?.r_frame_rate, frames: Number(v?.nb_read_frames), pixFmt: v?.pix_fmt, bitrateKbps: Math.round(Number(v?.bit_rate) / 1000) },
  audio: a ? { codec: a.codec_name, sampleRate: Number(a.sample_rate), channels: a.channels, bitrateKbps: Math.round(Number(a.bit_rate) / 1000), meanDb, maxDb } : null,
  errors,
};
fs.writeFileSync('out/probe.json', JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
console.log('Frames sampled into out/render-sheet.jpg: look at it.');
process.exit(errors.length ? 1 : 0);
