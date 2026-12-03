import { useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { boxToStage, cameraAt, highlightAt, projectBox, RULES } from '../plan.js';
import type { Plan } from '../Tutorial';
import { alpha, springIn, visibility } from './motion';

const PULSE = 1.1; // seconds per pulse

/**
 * A spotlight on the element in use: the rest of the screen dims, a ring
 * closes onto the element, pulses until the action lands, then glides to
 * the next element of the same run. The ring is an annotation, not app UI:
 * a thick brand band edged with dark lines, never mistaken for the app's
 * own focus outline, and readable on a light or a dark screen.
 */
export const Highlight: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const { fps } = plan;
  const h = highlightAt(plan, frame);
  if (!h) return null;
  const style = brand.highlight ?? {};
  const dim = style.dim ?? 0.5;
  // A ring measured on words inside a line keeps close to them, thinner, so
  // it clears the lines above and below and the words beside it.
  const compact = h.ring.compact;
  const width = compact ? Math.min(3, style.width ?? 5) : (style.width ?? 5);
  const ring = brand.colors.ring ?? brand.colors.emphasis;
  const line = brand.colors.ringOutline ?? brand.colors.captionBackground;
  const scrim = brand.colors.scrim ?? '#000000';

  const shown = visibility(frame, h.run.from, h.run.to, fps, 0.4, 0.35);
  // The ring starts wide and closes onto the element as the run begins.
  const close = 1 - springIn(frame, h.run.from, fps, 0.55);
  const padX = (compact ? 6 : (style.padding ?? 10)) + 28 * close;
  const padY = (compact ? 4 : (style.padding ?? 10)) + 28 * close;
  const b = projectBox(cameraAt(plan, frame), boxToStage(plan.geo, h.box));
  // The lit area and the ring share this box in every frame, gliding included.
  const r = rectOf(b, padX, padY);
  const radius = Math.min(compact ? 6 : (style.radius ?? 14), r.h / 2);

  // Pulse until the action lands (a click, the first key), or twice for a
  // ring that only points at a result.
  const until = h.ring.hit ?? h.ring.from + Math.round(2 * PULSE * fps);
  const t = (frame - h.ring.from) / fps;
  const e = (t % PULSE) / PULSE;
  const out = 1 - (1 - e) ** 3;
  const pulse = style.pulse !== false && frame < until && t >= 0 ? (1 - e) * 0.85 : 0;
  const grow = 6 + 30 * out;

  return (
    <>
      {dim > 0 ? (
        <svg width={RULES.width} height={RULES.height} style={{ position: 'absolute', left: 0, top: 0, opacity: shown }}>
          <defs>
            <mask id="spotlight">
              <rect width={RULES.width} height={RULES.height} fill="white" />
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={radius} fill="black" />
            </mask>
          </defs>
          <rect width={RULES.width} height={RULES.height} fill={scrim} fillOpacity={dim} mask="url(#spotlight)" />
        </svg>
      ) : null}
      {pulse > 0 ? (
        <div
          style={{
            position: 'absolute',
            left: r.x - grow,
            top: r.y - grow,
            width: r.w + 2 * grow,
            height: r.h + 2 * grow,
            boxSizing: 'border-box',
            borderRadius: radius + grow,
            border: `3px solid ${ring}`,
            opacity: pulse * shown,
          }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: r.x - width,
          top: r.y - width,
          width: r.w + 2 * width,
          height: r.h + 2 * width,
          boxSizing: 'border-box',
          borderRadius: radius + width,
          border: `${width}px solid ${ring}`,
          boxShadow: `0 0 0 1.5px ${line}, inset 0 0 0 1.5px ${line}, 0 0 26px ${alpha(ring, 0.55)}`,
          opacity: shown,
        }}
      />
      {/* Each label belongs to its ring: it fades in with it, and out when the ring's own time ends or the spotlight moves on, even while the run bridges a gap. */}
      {h.run.rings.map((ring, i) => {
        if (!ring.label) return null;
        const next = h.run.rings[i + 1];
        const end = next ? Math.min(ring.to, next.from + Math.round(0.3 * fps)) : ring.to;
        const o = visibility(frame, ring.from, end, fps, 0.4, 0.3);
        if (o <= 0) return null;
        const own = ring === h.ring ? r : rectOf(projectBox(cameraAt(plan, frame), boxToStage(plan.geo, ring.box)), ring.compact ? 6 : (style.padding ?? 10), ring.compact ? 4 : (style.padding ?? 10));
        return <Label key={i} text={ring.label} r={own} opacity={shown * o} />;
      })}
    </>
  );
};

const rectOf = (b: { x: number; y: number; width: number; height: number }, padX: number, padY: number) => ({ x: b.x - padX, y: b.y - padY, w: b.width + 2 * padX, h: b.height + 2 * padY });

/**
 * The step's label in a pill above the ring (below, or inside its top, when there is no room):
 * the element's name, or where a value comes from ("From: Website › Banner
 * text"), so the viewer reads what the ring points at.
 */
const Label: React.FC<{ text: string; r: { x: number; y: number; w: number; h: number }; opacity: number }> = ({ text, r, opacity }) => {
  const style = brand.highlight ?? {};
  // An estimate (about 17 px per character at 30 px) to keep the pill inside
  // the frame; a longer label wraps rather than running off the edge.
  const maxWidth = RULES.width / 2;
  const width = Math.min(maxWidth, text.length * 17 + 48);
  // Above the ring, else below it, else (a ring as tall as the screen) inside its top edge.
  const line = 48; // one line of the pill, px
  const above = r.y - 18 - line >= 24;
  const below = r.y + r.h + 18 + line <= RULES.height - 24;
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.max(24, Math.min(r.x, RULES.width - 24 - width)),
        top: above ? r.y - 18 : below ? r.y + r.h + 18 : Math.max(24, r.y + 18),
        transform: above ? 'translateY(-100%)' : undefined,
        maxWidth,
        boxSizing: 'border-box',
        background: style.label ?? brand.colors.accent,
        color: style.labelText ?? brand.colors.captionText,
        fontWeight: 600,
        fontSize: 30,
        padding: '6px 22px',
        borderRadius: 999,
        opacity,
      }}
    >
      {text}
    </div>
  );
};
