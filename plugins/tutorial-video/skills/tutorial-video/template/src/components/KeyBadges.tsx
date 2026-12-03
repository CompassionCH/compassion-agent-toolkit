import { useCurrentFrame } from 'remotion';
import { brand } from '../data';
import { RULES } from '../plan.js';
import type { Plan } from '../Tutorial';
import { captionStyle } from './Captions';
import { springIn, visibility } from './motion';

const NAMES: Record<string, Record<string, string>> = {
  mac: { ControlOrMeta: '⌘ cmd', Meta: '⌘ cmd', Control: '⌃ control', Alt: '⌥ option', Shift: '⇧ shift', Enter: '↩ return', Backspace: '⌫ delete', Escape: 'esc', Tab: '⇥ tab' },
  windows: { ControlOrMeta: 'Ctrl', Meta: 'Win', Control: 'Ctrl', Alt: 'Alt', Shift: '⇧ Shift', Enter: '↵ Enter', Backspace: '⌫ Backspace', Escape: 'Esc', Tab: '⇥ Tab' },
};

export const keyLabel = (key: string, keyboard: string) => NAMES[keyboard]?.[key] ?? (key.length === 1 ? key.toUpperCase() : key);

/** Keycaps for a shortcut, above the caption panel (at the top of a low framing), pressed down on the key frame. */
export const KeyBadges: React.FC<{ plan: Plan }> = ({ plan }) => {
  const frame = useCurrentFrame();
  const { fps } = plan;
  const shortcut = plan.shortcuts.find((k) => frame >= k.f - 0.15 * fps && frame < k.f + 1.5 * fps);
  if (!shortcut) return null;
  const from = Math.round(shortcut.f - 0.15 * fps);
  const to = Math.round(shortcut.f + 1.5 * fps);
  const o = visibility(frame, from, to, fps, 0.3, 0.3);
  const pop = 0.7 + 0.3 * springIn(frame, from, fps, 0.35);
  const down = frame >= shortcut.f && frame < shortcut.f + 0.15 * fps ? 4 : 0;
  const step = plan.steps.find((s) => frame >= s.from && frame < s.to);
  const top = step?.captionPosition === 'top';
  // A low framing puts its target (a notice) just above the caption, where the keycaps sit: they go to the top of the frame then.
  const low = !top && Boolean(step?.cam.low);
  const c = brand.colors;
  const offset = captionStyle().margin + 190;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: RULES.width,
        [top || low ? 'top' : 'bottom']: low ? captionStyle().margin : offset,
        display: 'flex',
        justifyContent: 'center',
        gap: 14,
        opacity: o,
        transform: `scale(${pop})`,
      }}
    >
      {shortcut.keys.map((k, i) => (
        <div
          key={i}
          style={{
            minWidth: 76,
            height: 76,
            padding: '0 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 16,
            background: '#fff',
            color: c.cardBackground,
            fontSize: 32,
            fontWeight: 700,
            border: `2px solid ${c.captionBackground}`,
            boxShadow: `0 ${8 - down}px 0 ${c.captionBackground}, 0 14px 30px rgba(0,0,0,.3)`,
            transform: `translateY(${down}px)`,
          }}
        >
          {keyLabel(k, plan.keyboard)}
        </div>
      ))}
    </div>
  );
};
