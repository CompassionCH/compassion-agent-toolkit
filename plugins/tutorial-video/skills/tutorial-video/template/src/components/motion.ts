import { spring } from 'remotion';

/** 0→1 spring that settles in `seconds` (critically damped: no bounce, never linear). */
export const springIn = (frame: number, start: number, fps: number, seconds = 0.45) =>
  spring({ frame: frame - start, fps, config: { damping: 200 }, durationInFrames: Math.max(1, Math.round(seconds * fps)) });

/** Visible between `from` and `to`, springing in and out. */
export const visibility = (frame: number, from: number, to: number, fps: number, inS = 0.35, outS = 0.3) =>
  Math.max(0, Math.min(springIn(frame, from, fps, inS), 1 - springIn(frame, to - Math.round(outS * fps), fps, outS)));

export const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
