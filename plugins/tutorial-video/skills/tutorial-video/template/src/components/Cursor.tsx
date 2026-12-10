import { useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { cameraAt, cursorAt, ease, project, sourceAt, toStage } from '../plan.js';
import type { Plan } from '../Tutorial';
import { alpha, springIn } from './motion';

const SIZE = 34;

/** The pointer, drawn from the timeline's path (the capture records none), with a ripple on each click. */
export const Cursor: React.FC<{ plan: Plan }> = ({ plan }) => (plan.touch ? <Finger plan={plan} /> : <Pointer plan={plan} />);

/**
 * A phone capture has no pointer: a fingertip shows just before each tap,
 * presses, and leaves a ripple; on a swipe it slides along the swipe.
 */
const Finger: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const { fps } = plan;
  const cam = cameraAt(plan, frame);
  const grow = 1 + 0.35 * (cam.z - 1);
  const color = brand.colors.ring ?? brand.colors.emphasis;
  const line = brand.colors.ringOutline ?? brand.colors.captionBackground;
  const at = (p: { x: number; y: number }) => project(cam, toStage(plan.geo, p));
  const dot = (key: string, p: { x: number; y: number }, opacity: number, press = 1) => {
    const r = 26 * grow * press;
    return (
      <div
        key={key}
        style={{ position: 'absolute', left: p.x - r, top: p.y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: alpha('#FFFFFF', 0.55), border: `3px solid ${line}`, boxShadow: '0 3px 10px rgba(0,0,0,.3)', opacity }}
      />
    );
  };
  const out: React.ReactNode[] = [];
  plan.clicks.forEach((c, i) => {
    const before = Math.round(0.35 * fps);
    const after = Math.round(0.3 * fps);
    if (frame < c.f - before || frame >= c.f + Math.round(0.45 * fps)) return;
    const pos = at(c);
    const q = springIn(frame, c.f, fps, 0.45);
    if (frame < c.f + after) {
      const show = frame < c.f ? (frame - (c.f - before)) / before : 1 - (frame - c.f) / after;
      out.push(dot(`t${i}`, pos, Math.min(1, show * 1.5), frame >= c.f - 3 && frame < c.f + 6 ? 0.82 : 1));
    }
    if (frame >= c.f) {
      const r = (12 + 30 * q) * grow;
      out.push(
        <div
          key={`r${i}`}
          style={{ position: 'absolute', left: pos.x - r, top: pos.y - r, width: 2 * r, height: 2 * r, borderRadius: '50%', border: `3px solid ${color}`, boxShadow: `0 0 0 1.5px ${line}`, background: alpha(color, 0.18 * (1 - q)), opacity: 1 - q }}
        />,
      );
    }
  });
  plan.swipes.forEach((w, i) => {
    const pad = Math.round(0.2 * fps);
    if (frame < w.from - pad || frame >= w.to + pad) return;
    const p = Math.min(1, Math.max(0, (frame - w.from) / Math.max(1, w.to - w.from)));
    const e = ease(p); // the capture's own easing: the finger stays on the page
    const pos = at({ x: w.a.x + (w.b.x - w.a.x) * e, y: w.a.y + (w.b.y - w.a.y) * e });
    const show = frame < w.from ? (frame - (w.from - pad)) / pad : frame > w.to ? 1 - (frame - w.to) / pad : 1;
    out.push(dot(`s${i}`, pos, show));
  });
  return <>{out}</>;
};

const Pointer: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const { fps } = plan;
  const cam = cameraAt(plan, frame);
  const p = cursorAt(plan, sourceAt(plan, frame));
  if (!p) return null;
  const at = project(cam, toStage(plan.geo, p));
  const grow = 1 + 0.35 * (cam.z - 1);
  const recent = plan.clicks.filter((c) => frame >= c.f - 4 && frame < c.f + 0.45 * fps);
  const press = recent.some((c) => frame >= c.f - 4 && frame < c.f + 8) ? 0.84 : 1;
  const color = brand.colors.ring ?? brand.colors.emphasis;
  const line = brand.colors.ringOutline ?? brand.colors.captionBackground;
  return (
    <>
      {recent.map((c, i) => {
        const q = springIn(frame, c.f, fps, 0.45);
        const pos = project(cam, toStage(plan.geo, c));
        const r = (10 + 24 * q) * grow;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: pos.x - r,
              top: pos.y - r,
              width: 2 * r,
              height: 2 * r,
              borderRadius: '50%',
              border: `3px solid ${color}`,
              boxShadow: `0 0 0 1.5px ${line}`,
              background: alpha(color, 0.18 * (1 - q)),
              opacity: frame < c.f ? 0 : 1 - q,
            }}
          />
        );
      })}
      <svg
        width={SIZE * grow}
        height={SIZE * grow}
        viewBox="0 0 24 24"
        style={{
          position: 'absolute',
          left: at.x - (5 / 24) * SIZE * grow,
          top: at.y - (2.5 / 24) * SIZE * grow,
          transformOrigin: '21% 10%',
          transform: `scale(${press})`,
          filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.35))',
          overflow: 'visible',
        }}
      >
        <path d="M5 2.5 L5 20.2 L9.4 16 L12.4 22.4 L15.5 21 L12.6 14.8 L18.8 14.8 Z" fill={brand.colors.cursor} stroke="#111" strokeWidth={1.3} strokeLinejoin="round" />
      </svg>
    </>
  );
};
