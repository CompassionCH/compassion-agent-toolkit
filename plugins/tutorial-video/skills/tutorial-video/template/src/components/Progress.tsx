import { brand } from '../data';
import type { Plan } from '../Tutorial';
import { alpha } from './motion';

/** One segment per chapter: done, current (filling), to come. */
export const Progress: React.FC<{ plan: Plan; frame: number }> = ({ plan, frame }) => {
  const c = brand.colors;
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {plan.chapters.map((ch) => {
        const fill = Math.max(0, Math.min(1, (frame - ch.contentFrom) / Math.max(1, ch.to - ch.contentFrom)));
        return (
          <div key={ch.id} style={{ width: 64, height: 6, borderRadius: 3, background: alpha(c.captionText, 0.22), overflow: 'hidden' }}>
            <div style={{ width: `${fill * 100}%`, height: '100%', background: c.emphasis }} />
          </div>
        );
      })}
    </div>
  );
};
