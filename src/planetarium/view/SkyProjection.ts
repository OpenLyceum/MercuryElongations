/**
 * SkyProjection.ts
 *
 * Stereographic projection of the observer's sky into view pixels, with the vector
 * helpers it works on. Directions are unit vectors in the north / east / up frame.
 */

import { clamp, toDegrees, toRadians } from "scenerystack/dot";
import { MERCURY_SKY_NODE_SETTINGS } from "../../MercuryElongationsConstants.js";
import type { SkyLookDirection } from "../model/PlanetariumModel.js";

export type Vec3 = { x: number; y: number; z: number };
export type Point = { x: number; y: number };

export const normalize = (v: Vec3): Vec3 => {
  const length = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / length, y: v.y / length, z: v.z / length };
};

export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

export const horizontalVector = (altitudeDeg: number, azimuthDeg: number): Vec3 => {
  const altitude = toRadians(altitudeDeg);
  const azimuth = toRadians(azimuthDeg);
  const cosAltitude = Math.cos(altitude);
  return { x: cosAltitude * Math.cos(azimuth), y: cosAltitude * Math.sin(azimuth), z: Math.sin(altitude) };
};

export class SkyProjection {
  private readonly width: number;
  private readonly height: number;
  private readonly forward: Vec3;
  private readonly right: Vec3;
  private readonly up: Vec3;
  private readonly focalPx: number;

  public constructor(width: number, height: number, look: SkyLookDirection, fieldOfViewDeg: number) {
    this.width = width;
    this.height = height;
    this.forward = horizontalVector(look.altitudeDeg, look.azimuthDeg);
    const azimuth = toRadians(look.azimuthDeg);
    this.right = { x: -Math.sin(azimuth), y: Math.cos(azimuth), z: 0 };
    this.up = {
      x: this.forward.y * this.right.z - this.forward.z * this.right.y,
      y: this.forward.z * this.right.x - this.forward.x * this.right.z,
      z: this.forward.x * this.right.y - this.forward.y * this.right.x,
    };
    this.focalPx = width / (4 * Math.tan(toRadians(fieldOfViewDeg) / 4));
  }

  public project(vector: Vec3): Point | null {
    const z = dot(vector, this.forward);
    if (z < -0.6) {
      return null;
    }
    const scale = (2 * this.focalPx) / (1 + z);
    return {
      x: this.width / 2 + scale * dot(vector, this.right),
      y: this.height / 2 - scale * dot(vector, this.up),
    };
  }

  /**
   * View y of the horizon at view x.
   *
   * The horizon projects to the circle s·(X² + Y²) − 4·f·c·Y − 4·f²·s = 0, where X and Y are
   * measured right and up from the view center and s, c are the sine and cosine of the camera
   * altitude. This is the root nearest the view center, written so that it stays exact as the
   * circle opens into a straight line at a level view. The circle's radius is at least 2·f,
   * which is wider than the view at every field of view, so the root always exists there.
   */
  public horizonY(x: number): number {
    const dx = x - this.width / 2;
    const s = this.forward.z;
    const c = this.up.z;
    const f = this.focalPx;
    const offset = s * (dx * dx - 4 * f * f);
    const up = offset / (2 * f * c + Math.sqrt(Math.max(0, 4 * f * f * c * c - s * offset)));
    return this.height / 2 - up;
  }

  /**
   * The camera turn that keeps the sky under a pointer that moved by (dx, dy) view pixels near
   * the view center. Azimuth lines close up toward the zenith, so the same distance on the sky
   * takes a larger turn in azimuth there.
   */
  public panForDrag(dx: number, dy: number): SkyLookDirection {
    const degreesPerPixel = toDegrees(1 / this.focalPx);
    const cosAltitude = clamp(this.up.z, MERCURY_SKY_NODE_SETTINGS.PAN_MIN_COS_ALTITUDE, 1);
    return { azimuthDeg: (-dx * degreesPerPixel) / cosAltitude, altitudeDeg: dy * degreesPerPixel };
  }
}
