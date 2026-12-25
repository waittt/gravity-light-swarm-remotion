import React, {useLayoutEffect, useRef} from 'react';
import {
  getMacroState,
  getStarPosition,
  getTwinkle,
  STARS,
  TAU,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  type MacroState,
  type StarColor,
  type StarRuntime,
} from '../lib/motion';

const SPRITE_SIZE = 128;
const SPRITE_HALF = SPRITE_SIZE / 2;
const GLOW_RADIUS = 700;

type SpriteMap = Record<StarColor, HTMLCanvasElement>;

const spriteStops: Record<StarColor, Array<[number, string]>> = {
  gold: [
    [0, 'rgba(255, 208, 152, 0.95)'],
    [0.04, 'rgba(255, 199, 140, 0.93)'],
    [0.085, 'rgba(250, 180, 122, 0.8)'],
    [0.145, 'rgba(235, 160, 108, 0.62)'],
    [0.24, 'rgba(210, 145, 105, 0.34)'],
    [0.34, 'rgba(188, 135, 108, 0.17)'],
    [0.46, 'rgba(166, 128, 108, 0.07)'],
    [0.6, 'rgba(148, 123, 110, 0.024)'],
    [0.78, 'rgba(134, 117, 110, 0.005)'],
    [0.92, 'rgba(130, 112, 108, 0)'],
    [1, 'rgba(130, 112, 108, 0)'],
  ],
  azure: [
    [0, 'rgba(202, 226, 246, 0.95)'],
    [0.045, 'rgba(184, 215, 238, 0.9)'],
    [0.1, 'rgba(144, 184, 214, 0.68)'],
    [0.16, 'rgba(112, 156, 191, 0.48)'],
    [0.24, 'rgba(91, 135, 171, 0.27)'],
    [0.33, 'rgba(75, 117, 152, 0.13)'],
    [0.44, 'rgba(64, 101, 134, 0.055)'],
    [0.58, 'rgba(55, 87, 116, 0.018)'],
    [0.74, 'rgba(48, 75, 100, 0.004)'],
    [0.88, 'rgba(45, 70, 95, 0)'],
    [1, 'rgba(45, 70, 95, 0)'],
  ],
  ivory: [
    [0, 'rgba(250, 226, 201, 0.95)'],
    [0.045, 'rgba(236, 217, 192, 0.9)'],
    [0.1, 'rgba(208, 185, 156, 0.7)'],
    [0.18, 'rgba(176, 153, 130, 0.48)'],
    [0.28, 'rgba(145, 126, 109, 0.28)'],
    [0.4, 'rgba(121, 108, 98, 0.14)'],
    [0.54, 'rgba(102, 95, 89, 0.055)'],
    [0.7, 'rgba(88, 85, 83, 0.016)'],
    [0.86, 'rgba(80, 79, 79, 0)'],
    [1, 'rgba(80, 79, 79, 0)'],
  ],
};

// Compact, higher-contrast cores used only while the cloud is collapsed. They
// keep individual stars legible inside the dense pearl without adding more
// wide halo light to the already bright center.
const sparkStops: Record<StarColor, Array<[number, string]>> = {
  gold: [
    [0, 'rgba(255, 236, 196, 1)'],
    [0.1, 'rgba(255, 216, 166, 1)'],
    [0.22, 'rgba(255, 185, 116, 0.9)'],
    [0.38, 'rgba(233, 150, 89, 0.55)'],
    [0.56, 'rgba(185, 120, 85, 0.18)'],
    [0.76, 'rgba(140, 98, 80, 0.03)'],
    [1, 'rgba(140, 98, 80, 0)'],
  ],
  azure: [
    [0, 'rgba(236, 248, 255, 1)'],
    [0.1, 'rgba(200, 229, 248, 1)'],
    [0.22, 'rgba(144, 189, 225, 0.9)'],
    [0.38, 'rgba(96, 144, 185, 0.55)'],
    [0.56, 'rgba(70, 110, 145, 0.18)'],
    [0.76, 'rgba(56, 88, 116, 0.03)'],
    [1, 'rgba(56, 88, 116, 0)'],
  ],
  ivory: [
    [0, 'rgba(255, 247, 229, 1)'],
    [0.1, 'rgba(247, 228, 201, 1)'],
    [0.22, 'rgba(219, 187, 153, 0.88)'],
    [0.38, 'rgba(170, 140, 117, 0.5)'],
    [0.56, 'rgba(130, 108, 95, 0.15)'],
    [0.76, 'rgba(100, 88, 82, 0.025)'],
    [1, 'rgba(100, 88, 82, 0)'],
  ],
};

interface SpriteSet {
  soft: SpriteMap;
  spark: SpriteMap;
}

let cachedSprites: SpriteSet | null = null;

const createSprite = (stops: Array<[number, string]>): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create star sprite context');
  }

  const gradient = ctx.createRadialGradient(
    SPRITE_HALF,
    SPRITE_HALF,
    0,
    SPRITE_HALF,
    SPRITE_HALF,
    SPRITE_HALF,
  );
  for (const [offset, colorValue] of stops) {
    gradient.addColorStop(offset, colorValue);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return canvas;
};

const getSprites = (): SpriteSet => {
  if (!cachedSprites) {
    cachedSprites = {
      soft: {
        gold: createSprite(spriteStops.gold),
        azure: createSprite(spriteStops.azure),
        ivory: createSprite(spriteStops.ivory),
      },
      spark: {
        gold: createSprite(sparkStops.gold),
        azure: createSprite(sparkStops.azure),
        ivory: createSprite(sparkStops.ivory),
      },
    };
  }
  return cachedSprites;
};

const drawBackdrop = (ctx: CanvasRenderingContext2D, macro: MacroState) => {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#151d27';
  ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);

  // Deep slate falloff with a cool, slightly elliptical bloom at the core.
  ctx.save();
  ctx.translate(macro.cx, macro.cy);
  ctx.scale(1.16, 0.94);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, GLOW_RADIUS);
  gradient.addColorStop(0, 'rgb(64, 92, 109)');
  gradient.addColorStop(0.09, 'rgb(63, 85, 100)');
  gradient.addColorStop(0.18, 'rgb(58, 73, 86)');
  gradient.addColorStop(0.3, 'rgb(53, 64, 75)');
  gradient.addColorStop(0.44, 'rgb(46, 54, 63)');
  gradient.addColorStop(0.6, 'rgb(39, 46, 54)');
  gradient.addColorStop(0.78, 'rgb(29, 35, 43)');
  gradient.addColorStop(0.92, 'rgb(23, 29, 38)');
  gradient.addColorStop(1, 'rgb(20, 26, 35)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, GLOW_RADIUS, 0, TAU);
  ctx.fill();
  ctx.restore();
};

const drawCollapseGlow = (ctx: CanvasRenderingContext2D, macro: MacroState) => {
  const energy = macro.energy;
  if (energy < 0.008) {
    return;
  }

  const centeredEnergy = Math.pow(energy, 2.1);
  const coreEnergy = Math.pow(energy, 1.75);

  // The warm halo is shaped like the collapsing cloud: an elongated diagonal
  // pearl whose width follows the measured minor/major eigenvalue ratio.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 1;
  ctx.translate(macro.cx, macro.cy);
  ctx.rotate(macro.axisAngle);
  ctx.scale(1, Math.max(0.52, macro.axisRatio));
  const radius = 440;
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  gradient.addColorStop(0, `rgba(255, 194, 146, ${0.4 * centeredEnergy})`);
  gradient.addColorStop(0.18, `rgba(250, 186, 142, ${0.32 * centeredEnergy})`);
  gradient.addColorStop(0.36, `rgba(236, 182, 148, ${0.22 * centeredEnergy})`);
  gradient.addColorStop(0.55, `rgba(215, 176, 151, ${0.13 * centeredEnergy})`);
  gradient.addColorStop(0.75, `rgba(187, 169, 155, ${0.06 * centeredEnergy})`);
  gradient.addColorStop(0.9, `rgba(166, 158, 153, ${0.02 * centeredEnergy})`);
  gradient.addColorStop(1, 'rgba(150, 150, 150, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Additive peach core: pulls the blue ambient glow toward the cream-colored
  // center visible while the particle cloud is fully pinched.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1;
  ctx.translate(macro.cx, macro.cy);
  ctx.rotate(macro.axisAngle);
  ctx.scale(1, Math.max(0.6, macro.axisRatio * 1.15));
  const coreRadius = 155;
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, coreRadius);
  core.addColorStop(0, `rgba(255, 193, 143, ${0.25 * coreEnergy})`);
  core.addColorStop(0.36, `rgba(244, 181, 131, ${0.13 * coreEnergy})`);
  core.addColorStop(0.72, `rgba(204, 156, 124, ${0.045 * coreEnergy})`);
  core.addColorStop(1, 'rgba(170, 140, 120, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, coreRadius, 0, TAU);
  ctx.fill();
  ctx.restore();
};

const drawSprite = (
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
  alpha: number,
) => {
  if (alpha <= 0.004 || radius <= 0) {
    return;
  }
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(
    sprite,
    x - radius,
    y - radius,
    radius * 2,
    radius * 2,
  );
};

const getStarRadius = (
  star: StarRuntime,
  macro: MacroState,
  radiusScale = 1,
): number => {
  const colorOffset =
    star.color === 'gold' ? 5.5 : star.color === 'azure' ? -0.5 : 2.5;
  const base = (21 + 11 * star.brightness) * star.size + colorOffset;
  return base * radiusScale * (1 + 0.03 * macro.energy);
};

const TRAIL_SAMPLES: Array<{seconds: number; alpha: number; size: number}> = [
  {seconds: 0.05, alpha: 0.022, size: 0.82},
  {seconds: 0.038, alpha: 0.034, size: 0.86},
  {seconds: 0.027, alpha: 0.052, size: 0.9},
  {seconds: 0.017, alpha: 0.075, size: 0.94},
  {seconds: 0.008, alpha: 0.1, size: 0.975},
];

const getMainAlpha = (star: StarRuntime): number => {
  switch (star.color) {
    case 'gold':
      return 0.27 + 0.35 * star.brightness;
    case 'azure':
      return 0.16 + 0.38 * star.brightness;
    case 'ivory':
      return 0.23 + 0.33 * star.brightness;
  }
};

const drawTrails = (
  ctx: CanvasRenderingContext2D,
  frame: number,
  sprites: SpriteSet,
) => {
  for (const sample of TRAIL_SAMPLES) {
    for (const star of STARS) {
      const seconds = sample.seconds * (0.65 + 0.55 * star.trail);
      const sampleFrame = frame - seconds * VIDEO_FPS;
      const sampleTime = sampleFrame / VIDEO_FPS;
      const macro = getMacroState(sampleFrame);
      const point = getStarPosition(star, sampleTime, macro);
      const alpha =
        sample.alpha *
        getMainAlpha(star) *
        (1 - 0.42 * macro.energy);
      const radius =
        getStarRadius(star, macro, sample.size) * (1 - 0.05 * macro.energy);
      drawSprite(ctx, sprites.soft[star.color], point.x, point.y, radius, alpha);
    }
  }
};

const drawStars = (
  ctx: CanvasRenderingContext2D,
  frame: number,
  sprites: SpriteSet,
) => {
  const time = frame / VIDEO_FPS;
  const macro = getMacroState(frame);

  for (const star of STARS) {
    const point = getStarPosition(star, time, macro);
    const twinkle = getTwinkle(star, time);
    const alpha = Math.min(
      1,
      getMainAlpha(star) * twinkle * (1 - 0.48 * macro.energy),
    );
    const radius = getStarRadius(star, macro) * (0.97 + 0.03 * twinkle);
    drawSprite(ctx, sprites.soft[star.color], point.x, point.y, radius, alpha);
  }
};

const drawSparks = (
  ctx: CanvasRenderingContext2D,
  frame: number,
  sprites: SpriteSet,
) => {
  const time = frame / VIDEO_FPS;
  const macro = getMacroState(frame);
  const collapseProgress = Math.max(
    0,
    Math.min(1, (macro.energy - 0.08) / 0.57),
  );
  const collapseBlend =
    collapseProgress * collapseProgress * (3 - 2 * collapseProgress);
  if (collapseBlend <= 0.004) {
    return;
  }

  for (const star of STARS) {
    const point = getStarPosition(star, time, macro);
    const twinkle = getTwinkle(star, time);
    const alpha =
      collapseBlend *
      (0.12 + 0.16 * star.brightness) *
      (0.97 + 0.03 * twinkle);
    const radius = getStarRadius(star, macro, 0.44);
    drawSprite(
      ctx,
      sprites.spark[star.color],
      point.x,
      point.y,
      radius,
      alpha,
    );
  }
};

const drawScene = (ctx: CanvasRenderingContext2D, frame: number) => {
  const sprites = getSprites();
  const macro = getMacroState(frame);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
  ctx.globalAlpha = 1;
  drawBackdrop(ctx, macro);
  drawCollapseGlow(ctx, macro);

  ctx.globalCompositeOperation = 'lighter';
  drawTrails(ctx, frame, sprites);
  drawStars(ctx, frame, sprites);
  drawSparks(ctx, frame, sprites);

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
};

export const StarfieldCanvas: React.FC<{frame: number}> = ({frame}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create the 2D canvas context');
    }
    drawScene(ctx, frame);
  }, [frame]);

  return (
    <canvas
      ref={canvasRef}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      aria-label="Animated amber and azure particle galaxy"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'block',
        width: '100%',
        height: '100%',
      }}
    />
  );
};
