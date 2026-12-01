import { Video } from '@remotion/media';
import { AbsoluteFill, Freeze, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { cameraAt, viewOf } from '../plan.js';
import type { Plan } from '../Tutorial';

/** The captured screen on the stage, under a camera that springs between targets. */
export const ScreenClip: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const v = viewOf(cameraAt(plan, frame));
  const { geo } = plan;
  const src = staticFile(plan.video.file);
  const inset = geo.ox > 0.5;
  const c = brand.colors;
  return (
    <AbsoluteFill style={{ transformOrigin: '0 0', transform: `scale(${v.z}) translate(${-v.x}px, ${-v.y}px)` }}>
      <AbsoluteFill style={{ background: c.stageTo ? `linear-gradient(135deg, ${c.stage}, ${c.stageTo})` : c.stage }} />
      <div
        style={{
          position: 'absolute',
          left: geo.ox,
          top: geo.oy,
          width: geo.sw,
          height: geo.sh,
          overflow: 'hidden',
          background: '#fff',
          borderRadius: inset ? (brand.layout?.radius ?? 14) : 0,
          boxShadow: inset ? '0 28px 70px rgba(0,0,0,.32), 0 6px 18px rgba(0,0,0,.18)' : 'none',
        }}
      >
        {plan.pieces.map((p, i) => {
          const screen = <Video src={src} trimBefore={Math.round(p.src * plan.fps)} muted objectFit="fill" style={{ width: '100%', height: '100%' }} />;
          return (
            <Sequence key={i} from={p.from} durationInFrames={p.duration} premountFor={plan.fps}>
              {p.freeze ? <Freeze frame={0}>{screen}</Freeze> : screen}
            </Sequence>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
