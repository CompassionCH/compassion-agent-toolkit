import { useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { parseEmphasis, RULES } from '../plan.js';
import type { Plan } from '../Tutorial';
import { alpha, springIn, visibility } from './motion';
import { Progress } from './Progress';

type Caption = Plan['captions'][number];

/** Consecutive captions share one panel; only the text changes inside it. */
function spans(captions: Caption[]) {
  const out: { from: number; to: number; position: string; items: Caption[] }[] = [];
  for (const c of captions) {
    const last = out.at(-1);
    if (last && c.from - last.to <= 2 && c.position === last.position && c.chapter === last.items[0].chapter) {
      last.to = c.to;
      last.items.push(c);
    } else out.push({ from: c.from, to: c.to, position: c.position, items: [c] });
  }
  return out;
}

export const captionStyle = () => {
  const cap = brand.caption ?? {};
  return {
    size: cap.size ?? 40,
    // Never wider than the stage's safe area: a portrait stage is 1080 px wide.
    width: Math.min(cap.width ?? 1320, Math.round(RULES.width * (1 - 2 * RULES.safeMargin))),
    weight: cap.weight ?? 500,
    boldWeight: cap.boldWeight ?? 700,
    opacity: cap.opacity ?? 0.94,
    margin: Math.round(RULES.height * RULES.safeMargin) + 10,
  };
};

/** Lower third: chapter label and progress on top, one idea below. */
export const Captions: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const { fps } = plan;
  const s = captionStyle();
  const c = brand.colors;
  const span = spans(plan.captions).find((sp) => frame >= sp.from && frame < sp.to);
  if (!span) return null;
  const shown = visibility(frame, span.from, span.to, fps, 0.45, 0.3);
  const slide = (1 - springIn(frame, span.from, fps, 0.45)) * 28;
  const chapter = plan.chapters[span.items[0].chapter];
  const top = span.position === 'top';
  return (
    <div
      style={{
        position: 'absolute',
        left: (RULES.width - s.width) / 2,
        width: s.width,
        [top ? 'top' : 'bottom']: s.margin,
        transform: `translateY(${top ? -slide : slide}px)`,
        opacity: shown,
        background: alpha(c.captionBackground, s.opacity),
        color: c.captionText,
        borderRadius: 22,
        padding: '22px 40px 28px',
        boxShadow: '0 18px 50px rgba(0,0,0,.28)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ fontSize: 22, fontWeight: 600, color: c.captionMuted }}>
          <span style={{ color: c.emphasis, marginRight: 12 }}>{String(chapter.index + 1).padStart(2, '0')}</span>
          {chapter.title}
        </div>
        <Progress plan={plan} frame={frame} />
      </div>
      <div style={{ display: 'grid' }}>
        {span.items.map((item, i) => {
          if (frame < item.from - 2 || frame >= item.to + 2) return null;
          // A growing caption keeps the words already on screen and fades in the rest.
          const grows = Boolean(item.prefix) && span.items[i - 1]?.text === item.prefix;
          const inFirst = i === 0 || grows;
          const added = grows ? springIn(frame, item.from, fps, 0.4) : 1;
          const next = span.items[i + 1];
          const continued = Boolean(next?.prefix) && next.prefix === item.text;
          const outLast = i === span.items.length - 1;
          const o = Math.min(inFirst ? 1 : springIn(frame, item.from, fps, 0.3), outLast ? 1 : continued ? (frame < item.to ? 1 : 0) : 1 - springIn(frame, item.to - Math.round(0.2 * fps), fps, 0.2));
          const dy = inFirst ? 0 : (1 - springIn(frame, item.from, fps, 0.35)) * 10;
          return (
            <div
              key={i}
              style={{ gridArea: '1 / 1', opacity: o, transform: `translateY(${dy}px)`, fontSize: s.size, lineHeight: 1.3, fontWeight: s.weight, whiteSpace: 'pre-line' }}
            >
              {(grows ? [{ text: item.prefix!, o: 1 }, { text: ` ${item.read}`, o: added }] : [{ text: item.text, o: 1 }]).flatMap((piece, k) =>
                parseEmphasis(piece.text).map((part, j) =>
                  part.bold ? (
                    <b key={`${k}-${j}`} style={{ fontWeight: s.boldWeight, color: c.emphasis, opacity: piece.o }}>
                      {part.text}
                    </b>
                  ) : (
                    <span key={`${k}-${j}`} style={{ opacity: piece.o }}>
                      {part.text}
                    </span>
                  ),
                ),
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
