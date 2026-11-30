import { Audio } from '@remotion/media';
import { Sequence, staticFile } from 'remotion';
import { brand } from '../data';
import type { Plan } from '../Tutorial';

/** UI sounds only: a soft click per click, a light tick per key, mixed low. */
export const Sounds: React.FC<{ plan: Plan }> = ({ plan }) => {
  const click = brand.sound?.click ?? 0.45;
  const key = brand.sound?.key ?? 0.22;
  return (
    <>
      {plan.clicks.map((c, i) => (
        <Sequence key={`c${i}`} from={c.f} durationInFrames={Math.round(0.25 * plan.fps)} layout="none">
          <Audio src={staticFile('sfx/click.wav')} volume={click} />
        </Sequence>
      ))}
      {plan.keys.map((f, i) => (
        <Sequence key={`k${i}`} from={f} durationInFrames={Math.round(0.15 * plan.fps)} layout="none">
          <Audio src={staticFile(`sfx/key-${(i % 3) + 1}.wav`)} volume={key} />
        </Sequence>
      ))}
    </>
  );
};
