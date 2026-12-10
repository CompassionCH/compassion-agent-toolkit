import { Composition } from 'remotion';
import { Tutorial } from './Tutorial';
import { brand, storyboard, timeline, voices } from './data';
import { buildPlan, RULES } from './plan.js';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Tutorial"
    component={Tutorial}
    fps={RULES.fps}
    width={RULES.width}
    height={RULES.height}
    durationInFrames={1}
    defaultProps={{ lang: storyboard.lang as string }}
    calculateMetadata={({ props }) => ({
      durationInFrames: buildPlan({ storyboard, timeline, brand, lang: props.lang, voice: voices[props.lang] ?? {} }).durationInFrames,
    })}
  />
);
