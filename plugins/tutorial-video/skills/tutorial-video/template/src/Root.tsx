import { Composition } from 'remotion';
import { Tutorial } from './Tutorial';
import { brand, storyboard, timeline } from './data';
import { buildPlan, RULES, setFormat } from './plan.js';

// The capture's shape sets the video's: a phone capture makes a portrait video.
setFormat(timeline.app?.viewport);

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
      durationInFrames: buildPlan({ storyboard, timeline, brand, lang: props.lang }).durationInFrames,
    })}
  />
);
