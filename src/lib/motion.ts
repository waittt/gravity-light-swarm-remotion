import keyframeData from '../data/macroKeyframes.json';
import seedData from '../data/seedStars.json';

export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const VIDEO_FPS = 30;
export const VIDEO_FRAMES = 240;
export const TAU = Math.PI * 2;

export type StarColor = 'gold' | 'azure' | 'ivory';

export interface SeedStar {
  x: number;
  y: number;
  color: StarColor;
  brightness: number;
}

interface MacroKeyframe {
  frame: number;
  cx: number;
  cy: number;
  cxx: number;
  cyy: number;
  cxy: number;
  warmAngle: number;
}

export interface MacroState {
  cx: number;
  cy: number;
  /** Symmetric square root of the observed galaxy covariance matrix. */
  dxx: number;
  dxy: number;
  dyy: number;
  /** Clockwise rotation of the warm/cool sector arrangement, in radians. */
  phi: number;
  /** 0 = fully dispersed, 1 = maximum collapse. */
  energy: number;
  axisAngle: number;
  axisRatio: number;
}

export interface StarRuntime extends SeedStar {
  u: number;
  v: number;
  size: number;
  trail: number;
  twinkleFrequency: number;
  twinklePhase: number;
  jitterR1: number;
  jitterR2: number;
  jitterFrequency1: number;
  jitterFrequency2: number;
  jitterPhase1: number;
  jitterPhase2: number;
  jitterTilt: number;
}

const keyframes = keyframeData as MacroKeyframe[];
const seeds = seedData as SeedStar[];
const times = keyframes.map((keyframe) => keyframe.frame);

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const lerp = (from: number, to: number, progress: number): number =>
  from + (to - from) * progress;

const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const progress = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return progress * progress * (3 - 2 * progress);
};

const hermiteAt = (values: number[], time: number): number => {
  const last = times.length - 1;
  const t = clamp(time, times[0], times[last]);

  let segment = 0;
  for (let i = 0; i < last; i++) {
    if (t >= times[i]) {
      segment = i;
    }
  }

  const t0 = times[segment];
  const t1 = times[segment + 1];
  const y0 = values[segment];
  const y1 = values[segment + 1];
  const h = t1 - t0;
  const s = (t - t0) / h;

  const tangentBefore =
    segment === 0
      ? (y1 - y0) / h
      : (values[segment + 1] - values[segment - 1]) /
        (times[segment + 1] - times[segment - 1]);
  const tangentAfter =
    segment === last - 1
      ? (y1 - y0) / h
      : (values[segment + 2] - values[segment]) /
        (times[segment + 2] - times[segment]);

  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;

  return (
    h00 * y0 +
    h10 * h * tangentBefore +
    h01 * y1 +
    h11 * h * tangentAfter
  );
};

const series = (key: keyof MacroKeyframe): number[] =>
  keyframes.map((keyframe) => keyframe[key] as number);

const seriesCache = new Map<keyof MacroKeyframe, number[]>();
const sampleSeries = (key: keyof MacroKeyframe, time: number): number => {
  let cached = seriesCache.get(key);
  if (!cached) {
    cached = series(key);
    seriesCache.set(key, cached);
  }
  return hermiteAt(cached, time);
};

const baseCxx = keyframes[0].cxx;
const baseCyy = keyframes[0].cyy;
const baseCxy = keyframes[0].cxy;
const baseDet = baseCxx * baseCyy - baseCxy * baseCxy;

export const getMacroState = (frame: number): MacroState => {
  const time = clamp(frame, 0, times[times.length - 1]);
  const cx = sampleSeries('cx', time);
  const cy = sampleSeries('cy', time);
  const cxx = Math.max(1, sampleSeries('cxx', time));
  const cyy = Math.max(1, sampleSeries('cyy', time));
  const rawCxy = sampleSeries('cxy', time);

  // Keep the interpolated covariance positive-definite even if a cubic segment
  // slightly overshoots between two measured keyframes.
  const cxyLimit = Math.sqrt(cxx * cyy) * 0.999;
  const cxy = clamp(rawCxy, -cxyLimit, cxyLimit);
  const determinant = Math.max(1, cxx * cyy - cxy * cxy);
  const trace = cxx + cyy;
  const covarianceRoot = Math.sqrt(determinant);
  const denominator = Math.sqrt(Math.max(1e-9, trace + 2 * covarianceRoot));

  const warmAngle = sampleSeries('warmAngle', time);
  const phi = ((warmAngle - keyframes[0].warmAngle) * Math.PI) / 180;

  const discriminant = Math.sqrt(
    Math.max(0, (trace * trace) / 4 - determinant),
  );
  const lambdaMajor = trace / 2 + discriminant;
  const lambdaMinor = Math.max(0, trace / 2 - discriminant);
  const axisAngle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
  const axisRatio = Math.sqrt(lambdaMinor / Math.max(1e-9, lambdaMajor));

  const energy = clamp(
    1 - Math.sqrt(determinant / Math.max(1e-9, baseDet)),
    0,
    1,
  );

  return {
    cx,
    cy,
    dxx: (cxx + covarianceRoot) / denominator,
    dxy: cxy / denominator,
    dyy: (cyy + covarianceRoot) / denominator,
    phi,
    energy,
    axisAngle,
    axisRatio,
  };
};

const createRandom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const baseMacro = getMacroState(0);
const baseRootDet = baseMacro.dxx * baseMacro.dyy - baseMacro.dxy ** 2;

const whitenSeedPosition = (x: number, y: number): [number, number] => {
  const dx = x - baseMacro.cx;
  const dy = y - baseMacro.cy;
  return [
    (baseMacro.dyy * dx - baseMacro.dxy * dy) / baseRootDet,
    (-baseMacro.dxy * dx + baseMacro.dxx * dy) / baseRootDet,
  ];
};

/**
 * Turn the 232 measured light cores into a self-contained particle system.
 * The seed positions are whitened so every later frame can be driven by the
 * measured covariance ellipse while the colors stay attached to their original
 * warm/cool sectors as those sectors slowly rotate clockwise.
 */
export const STARS: StarRuntime[] = seeds.map((seed, index) => {
  const [u, v] = whitenSeedPosition(seed.x, seed.y);
  const random = createRandom((index + 1) * 0x9e3779b1 + 0x51f15e);
  const colorRandom = createRandom((index + 1) * 0x85ebca6b + 0x27d4eb2f);

  // At the opening frame amber light occupies the upper arc and azure sweeps
  // underneath. Classify by angular distance from the measured amber centroid
  // rather than raw pixels, because the cool ambient light tints many cores.
  const angleDegrees =
    (Math.atan2(seed.y - baseMacro.cy, seed.x - baseMacro.cx) * 180) / Math.PI;
  let warmDistance = angleDegrees - keyframes[0].warmAngle;
  warmDistance = ((warmDistance + 540) % 360) - 180;
  const distanceFromWarmSector = Math.abs(warmDistance);
  const pick = colorRandom();
  let color: StarColor;
  if (distanceFromWarmSector < 72) {
    color = pick < 0.66 ? 'gold' : pick < 0.84 ? 'ivory' : 'azure';
  } else if (distanceFromWarmSector < 112) {
    color = pick < 0.38 ? 'gold' : pick < 0.58 ? 'ivory' : 'azure';
  } else {
    color = pick < 0.22 ? 'gold' : pick < 0.42 ? 'ivory' : 'azure';
  }

  return {
    ...seed,
    color,
    u,
    v,
    size: lerp(0.86, 1.14, random()) * (0.9 + seed.brightness * 0.2),
    trail: lerp(0.5, 1.35, random()),
    twinkleFrequency: lerp(3.4, 8.2, random()),
    twinklePhase: random() * TAU,
    jitterR1: lerp(0.03, 0.05, random()),
    jitterR2: lerp(0.02, 0.04, random()),
    jitterFrequency1: lerp(8.5, 15.5, random()),
    jitterFrequency2: lerp(2.4, 5.4, random()),
    jitterPhase1: random() * TAU,
    jitterPhase2: random() * TAU,
    jitterTilt: random() * TAU,
  };
});

export interface Point {
  x: number;
  y: number;
}

/**
 * Analytic particle position. Because it is a pure function of time, Remotion
 * can jump to any frame, scrub in the Studio, and render frames in parallel
 * without storing simulation state.
 */
export const getStarPosition = (
  star: StarRuntime,
  timeInSeconds: number,
  macro: MacroState = getMacroState(timeInSeconds * VIDEO_FPS),
): Point => {
  const fastAngle = star.jitterFrequency1 * timeInSeconds + star.jitterPhase1;
  const slowAngle = star.jitterFrequency2 * timeInSeconds + star.jitterPhase2;
  const fastX = Math.cos(fastAngle) * star.jitterR1;
  const fastY = Math.sin(fastAngle + star.jitterTilt) * star.jitterR1;
  const slowX = Math.cos(slowAngle) * star.jitterR2;
  const slowY = Math.sin(slowAngle + 1.17) * star.jitterR2;

  // A gentle shared wave keeps neighboring particles from moving as isolated
  // oscillators and gives the swarm a liquid, flowing quality.
  const flowX =
    0.013 * Math.sin(star.u * 1.8 + timeInSeconds * 2.2 + star.v * 1.1);
  const flowY =
    0.013 * Math.cos(star.v * 2.1 - timeInSeconds * 1.9 + star.u * 0.7);

  // Subtract each oscillator's value at t=0. The measured opening frame then
  // lands exactly on the seed positions, while negative-time trail samples
  // already curl away from those seeds and give frame 0 its motion-blur look.
  const fastX0 = Math.cos(star.jitterPhase1) * star.jitterR1;
  const fastY0 = Math.sin(star.jitterPhase1 + star.jitterTilt) * star.jitterR1;
  const slowX0 = Math.cos(star.jitterPhase2) * star.jitterR2;
  const slowY0 = Math.sin(star.jitterPhase2 + 1.17) * star.jitterR2;
  const flowX0 = 0.013 * Math.sin(star.u * 1.8 + star.v * 1.1);
  const flowY0 = 0.013 * Math.cos(star.v * 2.1 + star.u * 0.7);

  const localU = star.u + (fastX + slowX + flowX) - (fastX0 + slowX0 + flowX0);
  const localV = star.v + (fastY + slowY + flowY) - (fastY0 + slowY0 + flowY0);

  const cosPhi = Math.cos(macro.phi);
  const sinPhi = Math.sin(macro.phi);
  const rotatedU = cosPhi * localU - sinPhi * localV;
  const rotatedV = sinPhi * localU + cosPhi * localV;

  return {
    x: macro.cx + macro.dxx * rotatedU + macro.dxy * rotatedV,
    y: macro.cy + macro.dxy * rotatedU + macro.dyy * rotatedV,
  };
};

export const getTwinkle = (star: StarRuntime, timeInSeconds: number): number => {
  const wake = smoothstep(0, 0.24, clamp(timeInSeconds, 0, 10));
  return 1 - wake * 0.14 + wake * 0.14 * Math.sin(
    star.twinkleFrequency * timeInSeconds + star.twinklePhase,
  );
};
