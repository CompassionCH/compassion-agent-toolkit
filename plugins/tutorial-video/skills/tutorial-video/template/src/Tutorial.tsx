import { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';
import { Captions } from './components/Captions';
import { Cards } from './components/Cards';
import { Cursor } from './components/Cursor';
import { Highlight } from './components/Highlight';
import { KeyBadges } from './components/KeyBadges';
import { ScreenClip } from './components/ScreenClip';
import { Sounds } from './components/Sounds';
import { brand, storyboard, timeline, voices } from './data';
import { fontFamily } from './fonts';
import { buildPlan } from './plan.js';

export type { Plan } from "./plan.js";

export const Tutorial: React.FC<{ lang: string }> = ({ lang }) => {
  const plan = useMemo(() => buildPlan({ storyboard, timeline, brand, lang, voice: voices[lang] ?? {} }), [lang]);
  return (
    <AbsoluteFill style={{ fontFamily, background: brand.colors.stage }}>
      <ScreenClip plan={plan} />
      <Highlight plan={plan} />
      <Cursor plan={plan} />
      <Captions plan={plan} />
      <KeyBadges plan={plan} />
      <Cards plan={plan} />
      <Sounds plan={plan} />
    </AbsoluteFill>
  );
};
