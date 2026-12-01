import { useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { cameraAt, cursorAt, project, sourceAt, toStage } from '../plan.js';
import type { Plan } from '../Tutorial';
import { alpha, springIn } from './motion';

const SIZE = 34;

/** The pointer, drawn from the timeline's path (the capture records none), with a ripple on each click. */
export const Cursor: React.FC<{ plan: Plan }> = ({ plan }) => {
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
