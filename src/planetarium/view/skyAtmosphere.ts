import { SKY_ATMOSPHERE_SETTINGS } from "../../MercuryElongationsConstants.js";
/**
 * skyAtmosphere.ts
 *
 * Pure helpers for the planetarium's optional atmosphere (ported from Zenith's
 * SkyTwilight and sky-horizon): sky colors and star wash-out from the Sun's
 * altitude, and the on-screen ground region below the horizon.
 *
 * Twilight bands: day (Sun ≥ 0°), civil (−6°…0°), nautical (−12°…−6°),
 * astronomical (−18°…−12°), night (Sun < −18°).
 */

import { clamp } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Color } from "scenerystack/scenery";

const CIVIL_TWILIGHT_DEG: number = SKY_ATMOSPHERE_SETTINGS.CIVIL_TWILIGHT_DEG;
const ASTRONOMICAL_TWILIGHT_DEG: number = SKY_ATMOSPHERE_SETTINGS.ASTRONOMICAL_TWILIGHT_DEG;
const GROUND_EDGE_SEGMENTS: number = SKY_ATMOSPHERE_SETTINGS.GROUND_EDGE_SEGMENTS;

export type TwilightPalette = {
  readonly nightZenith: Color;
  readonly nightHorizon: Color;
  readonly nightGround: Color;
  readonly dayZenith: Color;
  readonly dayHorizon: Color;
  readonly dayGround: Color;
  readonly twilightHorizon: Color;
};

export type TwilightSkyColors = {
  readonly zenith: Color;
  readonly horizon: Color;
  readonly ground: Color;
};

const smoothstep = (value: number, lo: number, hi: number): number => {
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Star opacity: 1 below astronomical twilight, 0 once the Sun is up, fading between. */
export const starVisibilityFromSolarAltitude = (solarAltitudeDeg: number): number => {
  if (solarAltitudeDeg <= ASTRONOMICAL_TWILIGHT_DEG) {
    return 1;
  }
  if (solarAltitudeDeg >= 0) {
    return 0;
  }
  return 1 - smoothstep(solarAltitudeDeg, ASTRONOMICAL_TWILIGHT_DEG, 0);
};

/** Zenith / horizon / ground colors for the Sun's altitude; the horizon warms through twilight. */
export const twilightSkyColors = (solarAltitudeDeg: number, palette: TwilightPalette): TwilightSkyColors => {
  const dayAmount = smoothstep(solarAltitudeDeg, ASTRONOMICAL_TWILIGHT_DEG, CIVIL_TWILIGHT_DEG + 6);
  const warmPeak = Math.exp(-0.5 * ((solarAltitudeDeg - CIVIL_TWILIGHT_DEG) / 4) ** 2);
  const baseHorizon = Color.interpolateRGBA(palette.nightHorizon, palette.dayHorizon, dayAmount);
  return {
    zenith: Color.interpolateRGBA(palette.nightZenith, palette.dayZenith, dayAmount),
    horizon: Color.interpolateRGBA(baseHorizon, palette.twilightHorizon, warmPeak * (1 - dayAmount * 0.35)),
    ground: Color.interpolateRGBA(palette.nightGround, palette.dayGround, dayAmount),
  };
};

/**
 * The ground region (below the horizon) in view pixels: everything beneath the horizon's edge
 * across the view. The camera never rolls, so the ground is always on the lower side.
 *
 * @param horizonY - view y of the horizon at a view x
 */
export const groundShape = (horizonY: (x: number) => number, width: number, height: number): Shape => {
  const shape = new Shape();
  let lowest = height;
  for (let index = 0; index <= GROUND_EDGE_SEGMENTS; index++) {
    const x = (width * index) / GROUND_EDGE_SEGMENTS;
    const y = horizonY(x);
    lowest = Math.max(lowest, y);
    if (index === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  return shape
    .lineTo(width, lowest + 1)
    .lineTo(0, lowest + 1)
    .close();
};
