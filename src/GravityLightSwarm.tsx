import React from 'react';
import {
  AbsoluteFill,
  useCurrentFrame,
} from 'remotion';
import {StarfieldCanvas} from './components/StarfieldCanvas';

/**
 * “引力光群 · 原创 03”
 *
 * A quiet, logo-free starfield: warm amber stars occupy the upper arc, cool
 * azure stars sweep underneath, and the entire galaxy breathes inward to a
 * diagonal white-gold spindle before blooming back into a slow turning disc.
 */
export const GravityLightSwarm: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{backgroundColor: '#151d27'}}>
      <StarfieldCanvas frame={frame} />
      {/* Very light optical vignette; keeps the corners moody without clipping
          the star glow that extends toward all four edges of the 16:9 frame. */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse 74% 80% at 50% 50%, rgba(5, 10, 17, 0) 58%, rgba(5, 10, 17, 0.18) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
