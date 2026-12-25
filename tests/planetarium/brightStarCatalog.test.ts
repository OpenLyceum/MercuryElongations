import { describe, expect, it } from "vitest";
import {
  BRIGHT_STAR_COUNT,
  BRIGHT_STAR_DEC_DEG,
  BRIGHT_STAR_MAG,
  BRIGHT_STAR_RA_HOURS,
} from "../../src/planetarium/model/BrightStarCatalog.js";

const isListed = (raHours: number, declinationDeg: number): boolean =>
  BRIGHT_STAR_RA_HOURS.some(
    (ra, index) =>
      Math.abs(ra - raHours) < 0.01 && Math.abs((BRIGHT_STAR_DEC_DEG[index] as number) - declinationDeg) < 0.1,
  );

describe("bright star catalog", () => {
  it("has one entry per star in every array, brightest first", () => {
    expect(BRIGHT_STAR_RA_HOURS.length).toBe(BRIGHT_STAR_COUNT);
    expect(BRIGHT_STAR_DEC_DEG.length).toBe(BRIGHT_STAR_COUNT);
    expect(BRIGHT_STAR_MAG.length).toBe(BRIGHT_STAR_COUNT);
    expect([...BRIGHT_STAR_MAG].sort((a, b) => a - b)).toEqual(BRIGHT_STAR_MAG);
  });

  it("leaves out variables listed at a peak brightness they rarely reach", () => {
    expect(isListed(6.752, -16.72), "Sirius, as a control").toBe(true);
    expect(isListed(15.992, 25.92), "T Coronae Borealis").toBe(false);
    expect(isListed(19.843, 32.91), "Chi Cygni").toBe(false);
  });
});
