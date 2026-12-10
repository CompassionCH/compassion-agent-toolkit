import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { brand } from '../data';
import type { Plan } from '../Tutorial';
import { CHECKLIST, RULES } from '../plan.js';
import { springIn, visibility } from './motion';

type Card = Plan['cards'][number];

/** The brand's multicolour rule, drawn in from the left. */
const Thread: React.FC<{ progress: number; edge: 'top' | 'bottom' }> = ({ progress, edge }) => {
  const parts = brand.thread ?? [[brand.colors.emphasis, 1]];
  const total = parts.reduce((n, [, w]) => n + w, 0);
  return (
    <div style={{ position: 'absolute', left: 0, [edge]: 0, height: 12, width: RULES.width * progress, overflow: 'hidden' }}>
      <div style={{ display: 'flex', width: RULES.width, height: '100%' }}>
        {parts.map(([color, w], i) => (
          <div key={i} style={{ width: (w / total) * RULES.width, background: color }} />
        ))}
      </div>
    </div>
  );
};

const Bar: React.FC<{ progress: number }> = ({ progress }) => (
  <div style={{ width: 72 * progress, height: 6, borderRadius: 3, background: brand.colors.emphasis, margin: '28px auto 0' }} />
);

/** Title, subtitle and logo of the intro and outro cards. */
const TitleCard: React.FC<{ card: Card; frame: number; fps: number; last: boolean }> = ({ card, frame, fps, last }) => {
  const c = brand.colors;
  const inT = (delay: number) => springIn(frame, card.from + delay * fps, fps, 0.6);
  // When the screen comes next, the title is gone before the background
  // fades (its last 0.4 s), so it never shows over the screen.
  const out = card.kind === 'intro' ? 1 - springIn(frame, card.to - (last ? 0.85 : 0.45) * fps, fps, 0.4) : 1;
  const lift = (p: number) => ({ opacity: p * out, transform: `translateY(${(1 - p) * 26 - (1 - out) * 18}px)` });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: c.cardText, padding: `0 ${Math.round(RULES.width * 0.1)}px` }}>
      {brand.logo ? (
        <Img src={staticFile(brand.logo.src)} style={{ width: brand.logo.width, marginBottom: 72, ...lift(inT(0)) }} />
      ) : (
        <div style={{ fontSize: 34, fontWeight: 700, marginBottom: 56, ...lift(inT(0)) }}>{brand.appName}</div>
      )}
      <div style={{ fontSize: brand.cards?.titleSize ?? 92, fontWeight: 700, lineHeight: 1.1, whiteSpace: 'pre-line', ...lift(inT(0.12)) }}>{card.title}</div>
      <div style={lift(inT(0.2))}>
        <Bar progress={inT(0.25)} />
      </div>
      {card.subtitle ? <div style={{ fontSize: 40, fontWeight: 500, marginTop: 30, color: c.cardMuted, ...lift(inT(0.3)) }}>{card.subtitle}</div> : null}
      {card.items?.length ? <Items items={card.items} frame={frame} from={card.from} fps={fps} /> : null}
    </AbsoluteFill>
  );
};

/** The outro's checklist: one line per item, each ticked in turn. */
const Items: React.FC<{ items: string[]; frame: number; from: number; fps: number }> = ({ items, frame, from, fps }) => {
  const c = brand.colors;
  return (
    <div style={{ marginTop: 56, display: 'flex', flexDirection: 'column', gap: 26, textAlign: 'left' }}>
      {items.map((it, i) => {
        const p = springIn(frame, from + (CHECKLIST.first + i * CHECKLIST.step) * fps, fps, CHECKLIST.tick);
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 26, opacity: p, transform: `translateX(${(1 - p) * 40}px)` }}>
            <svg width={44} height={44} viewBox="0 0 24 24" style={{ flex: 'none' }}>
              <circle cx={12} cy={12} r={11} fill={c.accent} />
              <path d="M7 12.5 L10.5 16 L17 9" stroke={c.cardText} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={{ fontSize: 38, fontWeight: 500 }}>{it}</div>
          </div>
        );
      })}
    </div>
  );
};

const ChapterCard: React.FC<{ card: Card; frame: number; fps: number }> = ({ card, frame, fps }) => {
  const c = brand.colors;
  const inT = (delay: number) => springIn(frame, card.from + delay * fps, fps, 0.5);
  const out = 1 - springIn(frame, card.to - 0.4 * fps, fps, 0.35);
  const lift = (p: number) => ({ opacity: p * out, transform: `translateY(${(1 - p) * 26 - (1 - out) * 18}px)` });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: c.cardText }}>
      <div style={{ fontSize: 40, fontWeight: 700, color: c.emphasis, ...lift(inT(0.05)) }}>{String((card.index ?? 0) + 1).padStart(2, '0')}</div>
      <div style={{ fontSize: 88, fontWeight: 700, lineHeight: 1.1, marginTop: 18, ...lift(inT(0.12)) }}>{card.title}</div>
      <div style={lift(inT(0.18))}>
        <Bar progress={inT(0.22)} />
      </div>
    </AbsoluteFill>
  );
};

/** Intro, chapter and outro cards. Adjacent cards share one background. */
export const Cards: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const { fps } = plan;
  const runs: { from: number; to: number }[] = [];
  for (const k of plan.cards) {
    const last = runs.at(-1);
    if (last && k.from - last.to <= 1) last.to = k.to;
    else runs.push({ from: k.from, to: k.to });
  }
  const run = runs.find((r) => frame >= r.from && frame < r.to);
  if (!run) return null;
  const bg = visibility(frame, run.from === 0 ? -fps : run.from, run.to >= plan.durationInFrames ? plan.durationInFrames + fps : run.to, fps, 0.35, 0.4);
  const card = plan.cards.find((k) => frame >= k.from && frame < k.to)!;
  const c = brand.colors;
  // A slow push-in keeps a card alive while it is read: never a frozen frame.
  const drift = interpolate(frame, [card.from, card.to], [1, brand.cards?.drift ?? 1.035], { easing: Easing.inOut(Easing.quad), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(120% 120% at 50% 0%, ${c.cardBackground}, ${c.cardBackgroundTo ?? c.cardBackground})` }} />
      <Thread progress={springIn(frame, run.from, fps, 0.8)} edge={brand.cards?.thread ?? 'bottom'} />
      <AbsoluteFill style={{ scale: String(drift) }}>
        {card.kind === 'chapter' ? <ChapterCard card={card} frame={frame} fps={fps} /> : <TitleCard card={card} frame={frame} fps={fps} last={card.to === run.to} />}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
