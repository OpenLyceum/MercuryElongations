import { Body, Horizon, MakeTime, Observer, SiderealTime } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import {
  apparentAngularSeparationDeg,
  createCatalogToDateTransform,
  equatorialToHorizonVector,
  heliocentricState,
  mercurySnapshot,
  refractedHorizonVector,
} from "../../../src/common/astronomy/mercuryEphemeris.js";
import {
  BEREA_LATITUDE_DEG,
  BEREA_LONGITUDE_DEG,
  DEFAULT_CIVIL_TIME_MS,
} from "../../../src/MercuryElongationsConstants.js";

const BEREA = { latitudeDeg: BEREA_LATITUDE_DEG, longitudeDeg: BEREA_LONGITUDE_DEG };

describe("Mercury ephemeris", () => {
  it("places stars with the same refraction as the Sun and Mercury", () => {
    const observer = new Observer(BEREA_LATITUDE_DEG, 0, 0);
    let nearHorizon = 0;
    for (let hour = 0; hour < 24; hour += 0.25) {
      const time = MakeTime(new Date(DEFAULT_CIVIL_TIME_MS + hour * 3_600_000));
      for (const [ra, dec] of [
        [6.752, -16.72],
        [14.261, 19.18],
        [2.53, 89.26],
      ] as const) {
        const expected = Horizon(time, observer, ra, dec, "normal");
        const star = refractedHorizonVector(equatorialToHorizonVector(ra, dec, BEREA_LATITUDE_DEG, SiderealTime(time)));
        const altitudeDeg = (Math.asin(star.z) * 180) / Math.PI;
        const azimuthDeg = ((Math.atan2(star.y, star.x) * 180) / Math.PI + 360) % 360;
        expect(altitudeDeg).toBeCloseTo(expected.altitude, 6);
        expect(azimuthDeg).toBeCloseTo(expected.azimuth, 6);
        nearHorizon += Math.abs(altitudeDeg) < 5 ? 1 : 0;
      }
    }
    expect(nearHorizon).toBeGreaterThan(0);
  });

  it("computes the approved opening geometry", () => {
    const snapshot = mercurySnapshot(DEFAULT_CIVIL_TIME_MS, BEREA);
    expect(snapshot.elongationDeg).toBeCloseTo(8.216, 2);
    expect(snapshot.direction).toBe("east");
    expect(snapshot.visibility).toBe("evening");
    expect(snapshot.sun.altitudeDeg).toBeGreaterThan(25);
    expect(snapshot.mercury.altitudeDeg).toBeGreaterThan(20);
  });

  it("returns plausible heliocentric distances", () => {
    const earth = heliocentricState(Body.Earth, DEFAULT_CIVIL_TIME_MS);
    const mercury = heliocentricState(Body.Mercury, DEFAULT_CIVIL_TIME_MS);
    expect(earth.distanceAu).toBeGreaterThan(0.98);
    expect(earth.distanceAu).toBeLessThan(1.02);
    expect(mercury.distanceAu).toBeGreaterThan(0.3);
    expect(mercury.distanceAu).toBeLessThan(0.47);
  });

  it("moves the sky with the observer but not the elongation", () => {
    const berea = mercurySnapshot(DEFAULT_CIVIL_TIME_MS, BEREA);
    const sydney = mercurySnapshot(DEFAULT_CIVIL_TIME_MS, { latitudeDeg: -33.87, longitudeDeg: 151.21 });
    expect(sydney.elongationDeg).toBeCloseTo(berea.elongationDeg, 3);
    // Local noon in Berea is the middle of the night in Sydney.
    expect(sydney.sun.altitudeDeg).toBeLessThan(0);
    const northPole = mercurySnapshot(DEFAULT_CIVIL_TIME_MS, { latitudeDeg: 90, longitudeDeg: 0 });
    // At the pole, altitude equals declination (small refraction aside).
    expect(northPole.sun.altitudeDeg).toBeCloseTo(northPole.sun.declinationDeg, 0);
  });

  it("precesses J2000 catalog stars to the historical sky", () => {
    const siriusRaHours = 6.752;
    const siriusDeclinationDeg = -16.716;
    const ofDate = createCatalogToDateTransform(Date.UTC(1600, 0, 1))(siriusRaHours, siriusDeclinationDeg);
    const raShiftDeg = (ofDate.raHours - siriusRaHours) * 15;
    expect(
      Math.hypot(
        raShiftDeg * Math.cos((siriusDeclinationDeg * Math.PI) / 180),
        ofDate.declinationDeg - siriusDeclinationDeg,
      ),
    ).toBeGreaterThan(4);
    const atJ2000 = createCatalogToDateTransform(Date.UTC(2000, 0, 1, 12))(siriusRaHours, siriusDeclinationDeg);
    expect(atJ2000.raHours).toBeCloseTo(siriusRaHours, 3);
    expect(atJ2000.declinationDeg).toBeCloseTo(siriusDeclinationDeg, 2);
  });

  it("measures the same apparent directions as the sky arc", () => {
    const snapshot = mercurySnapshot(Date.UTC(1600, 2, 20, 22), BEREA);
    const apparent = apparentAngularSeparationDeg(snapshot.sun, snapshot.mercury);
    expect(apparent).toBeCloseTo(22.02, 1);
    expect(Math.abs(apparent - snapshot.elongationDeg)).toBeGreaterThan(0.5);
  });
});
