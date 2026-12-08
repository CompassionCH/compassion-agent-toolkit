import { Audio } from '@remotion/media';
import { Sequence, staticFile } from 'remotion';
import { brand } from '../data';
import type { Plan } from '../Tutorial';

/** A soft click per click, a light tick per key, mixed low; a recorded voice-over over them, the UI sounds ducked while it speaks. */
export const Sounds: React.FC<{ plan: Plan }> = ({ plan }) => {
  const speaking = (f: number) => plan.voices.some((v) => f >= v.f && f < v.f + v.frames);
  const duck = brand.sound?.duck ?? 0.4;
  const click = (f: number) => (brand.sound?.click ?? 0.45) * (speaking(f) ? duck : 1);
  const key = (f: number) => (brand.sound?.key ?? 0.22) * (speaking(f) ? duck : 1);
  return (
    <>
      {plan.voices.map((v) => (
        <Sequence key={`v${v.id}`} from={v.f} durationInFrames={v.frames + Math.round(0.2 * plan.fps)} layout="none">
          <Audio src={staticFile(v.src)} volume={brand.sound?.voice ?? 1} />
        </Sequence>
      ))}
      {plan.clicks.map((c, i) => (
        <Sequence key={`c${i}`} from={c.f} durationInFrames={Math.round(0.25 * plan.fps)} layout="none">
          <Audio src={staticFile('sfx/click.wav')} volume={click(c.f)} />
        </Sequence>
      ))}
      {plan.keys.map((f, i) => (
        <Sequence key={`k${i}`} from={f} durationInFrames={Math.round(0.15 * plan.fps)} layout="none">
          <Audio src={staticFile(`sfx/key-${(i % 3) + 1}.wav`)} volume={key(f)} />
        </Sequence>
      ))}
    </>
  );
};
