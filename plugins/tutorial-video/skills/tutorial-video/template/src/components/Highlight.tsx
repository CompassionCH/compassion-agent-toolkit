import { useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { boxToStage, cameraAt, projectBox } from '../plan.js';
import type { Plan } from '../Tutorial';
import { alpha, springIn, visibility } from './motion';

/** A ring around the element in use, from the cursor's approach until just after the action. */
export const Highlight: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const cam = cameraAt(plan, frame);
  // An annotation, not app UI: a brand band between two dark lines reads on any screen
  // and is never mistaken for the app's own focus or selection outline.
  const ring = brand.colors.ring ?? brand.colors.emphasis;
  const line = brand.colors.ringOutline ?? brand.colors.captionBackground;
  const rings = plan.steps.flatMap((s) => s.rings).filter((r) => frame >= r.from && frame < r.to);
  return (
    <>
      {rings.map((r, i) => {
        const b = projectBox(cam, boxToStage(plan.geo, r.box));
        const o = visibility(frame, r.from, r.to, plan.fps, 0.3, 0.25);
        const grow = 1 - springIn(frame, r.from, plan.fps, 0.4);
        const pad = 12 + 12 * grow;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: b.x - pad,
              top: b.y - pad,
              width: b.width + 2 * pad,
              height: b.height + 2 * pad,
              borderRadius: 14,
              border: `5px solid ${ring}`,
              boxShadow: `0 0 0 2px ${line}, inset 0 0 0 2px ${line}, 0 8px 24px ${alpha(line, 0.35)}`,
              opacity: o,
            }}
          />
        );
      })}
    </>
  );
};
