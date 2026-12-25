import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { horizontalVector, SkyProjection } from "../../src/planetarium/view/SkyProjection.js";
import { groundShape } from "../../src/planetarium/view/skyAtmosphere.js";

const WIDTH = 724;
const HEIGHT = 520;
const FIELDS_OF_VIEW = [10, 30, 72, 120, 150];

/** Strictly inside the view, clear of the ground shape's own side and bottom edges. */
const inView = (point: { x: number; y: number }): boolean =>
  point.x > 1 && point.x < WIDTH - 1 && point.y > 1 && point.y < HEIGHT - 1;

describe("horizon and ground", () => {
  it.each(FIELDS_OF_VIEW)("puts the ground's edge on the projected horizon, field of view %i°", (fieldOfViewDeg) => {
    let compared = 0;
    for (const altitudeDeg of [-89, -45, -10, -5, -0.01, 0, 0.01, 2, 5, 8.1, 10, 30, 60, 89]) {
      for (const azimuthDeg of [0, 90, 240, 270, 359]) {
        const projection = new SkyProjection(WIDTH, HEIGHT, { altitudeDeg, azimuthDeg }, fieldOfViewDeg);
        const ground = groundShape((x) => projection.horizonY(x), WIDTH, HEIGHT);
        for (let azimuth = 0; azimuth < 360; azimuth += 1.5) {
          const point = projection.project(horizontalVector(0, azimuth));
          if (!(point && inView(point))) {
            continue;
          }
          const where = `camera ${altitudeDeg}°, ${azimuthDeg}°; horizon at ${azimuth}°`;
          expect(projection.horizonY(point.x), where).toBeCloseTo(point.y, 4);
          expect(ground.containsPoint(new Vector2(point.x, point.y + 1)), where).toBe(true);
          expect(ground.containsPoint(new Vector2(point.x, point.y - 1)), where).toBe(false);
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(50);
  });

  it("fills the view when looking down and leaves it empty when looking up", () => {
    const center = new Vector2(WIDTH / 2, HEIGHT / 2);
    for (const [altitudeDeg, isGround] of [
      [-80, true],
      [80, false],
    ] as const) {
      const projection = new SkyProjection(WIDTH, HEIGHT, { altitudeDeg, azimuthDeg: 200 }, 40);
      expect(groundShape((x) => projection.horizonY(x), WIDTH, HEIGHT).containsPoint(center)).toBe(isGround);
    }
  });
});

describe("panForDrag", () => {
  it.each([-60, 0, 40, 75])("keeps the grabbed point under the pointer at altitude %i°", (altitudeDeg) => {
    for (const fieldOfViewDeg of FIELDS_OF_VIEW) {
      const look = { altitudeDeg, azimuthDeg: 100 };
      const pan = new SkyProjection(WIDTH, HEIGHT, look, fieldOfViewDeg).panForDrag(4, 3);
      const after = new SkyProjection(
        WIDTH,
        HEIGHT,
        { altitudeDeg: altitudeDeg + pan.altitudeDeg, azimuthDeg: look.azimuthDeg + pan.azimuthDeg },
        fieldOfViewDeg,
      );
      const point = after.project(horizontalVector(altitudeDeg, look.azimuthDeg));
      expect(Math.abs((point?.x ?? 0) - WIDTH / 2 - 4)).toBeLessThan(0.5);
      expect(Math.abs((point?.y ?? 0) - HEIGHT / 2 - 3)).toBeLessThan(0.5);
    }
  });

  it("stays finite at the zenith", () => {
    const pan = new SkyProjection(WIDTH, HEIGHT, { altitudeDeg: 90, azimuthDeg: 0 }, 72).panForDrag(10, 0);
    expect(Math.abs(pan.azimuthDeg)).toBeLessThan(60);
  });
});
