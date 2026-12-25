import React from 'react';
import {Composition} from 'remotion';
import {GravityLightSwarm} from './GravityLightSwarm';
import {
  VIDEO_FPS,
  VIDEO_FRAMES,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from './lib/motion';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="GravityLightSwarm"
      component={GravityLightSwarm}
      durationInFrames={VIDEO_FRAMES}
      fps={VIDEO_FPS}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
    />
  );
};
