// Synthesizes the UI sounds with ffmpeg: nothing to license, nothing downloaded.
// public/sfx/click.wav: a soft click. public/sfx/key-1..3.wav: light key ticks.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

fs.mkdirSync('public/sfx', { recursive: true });
const make = (file, expr, seconds) =>
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `aevalsrc='${expr}':s=48000:d=${seconds}`, '-af', 'lowpass=f=7000,afade=t=out:st=0:d=' + seconds, '-ac', '2', '-c:a', 'pcm_s16le', `public/sfx/${file}`]);

// Click: a short mid-high tick over a low thump, peaking around -8 dBFS.
make('click.wav', '0.22*exp(-t*90)*sin(2*PI*150*t)+0.2*exp(-t*260)*sin(2*PI*2100*t)+0.1*exp(-t*380)*(random(0)*2-1)', 0.08);
// Key ticks: three pitches so typing does not sound looped.
[3300, 3800, 4300].forEach((f, i) => make(`key-${i + 1}.wav`, `0.16*exp(-t*420)*sin(2*PI*${f}*t)+0.08*exp(-t*650)*(random(0)*2-1)`, 0.035));
console.log('Wrote public/sfx/click.wav and key-1..3.wav');
