import { describe, expect, it } from "vitest";
import { MercurySystemModel } from "../../../src/common/model/MercurySystemModel.js";
import {
  BEREA_LATITUDE_DEG,
  BEREA_LONGITUDE_DEG,
  DEFAULT_CIVIL_TIME_MS,
  DEFAULT_FIELD_OF_VIEW_DEG,
  EVENT_NOW_HOLD_SECONDS,
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_SIDEREAL_DAY,
  TIME_RATE_DAYS_PER_SECOND,
  TIME_RATE_INDEX_RANGE,
} from "../../../src/MercuryElongationsConstants.js";
import { OrbitsModel } from "../../../src/orbits/model/OrbitsModel.js";
import { PlanetariumModel } from "../../../src/planetarium/model/PlanetariumModel.js";

describe("MercurySystemModel", () => {
  it("starts paused at the historical default", () => {
    const model = new MercurySystemModel();
    expect(model.timer.isPlayingProperty.value).toBe(false);
    expect(model.civilTimeMsProperty.value).toBe(DEFAULT_CIVIL_TIME_MS);
  });

  it("advances at the selected days-per-second rate", () => {
    const model = new MercurySystemModel();
    model.timer.isPlayingProperty.value = true;
    model.step(0.5);
    expect(model.civilTimeMsProperty.value).toBe(DEFAULT_CIVIL_TIME_MS + 0.5 * MILLISECONDS_PER_DAY);
  });

  it("shares one live state across both screens", () => {
    const system = new MercurySystemModel();
    const planetarium = new PlanetariumModel(system);
    const orbits = new OrbitsModel(system);
    planetarium.system.jumpDays(3);
    expect(orbits.system.civilTimeMsProperty.value).toBe(DEFAULT_CIVIL_TIME_MS + 3 * MILLISECONDS_PER_DAY);
  });

  it("supports fixed, Sun-centered, and Mercury-centered planetarium frames", () => {
    const planetarium = new PlanetariumModel(new MercurySystemModel());
    const sunDirection = planetarium.getLookDirection();
    expect(planetarium.skyViewModeProperty.value).toBe("sun");

    planetarium.skyViewModeProperty.value = "fixed";
    planetarium.system.jumpDays(10);
    expect(planetarium.getLookDirection()).toEqual(sunDirection);

    planetarium.skyViewModeProperty.value = "mercury";
    expect(planetarium.getLookDirection().azimuthDeg).toBe(
      planetarium.system.snapshotProperty.value.mercury.azimuthDeg,
    );
    planetarium.reset();
    expect(planetarium.skyViewModeProperty.value).toBe("sun");
  });

  it("jumps to adjacent greatest elongations", () => {
    const model = new MercurySystemModel();
    const initial = model.civilTimeMsProperty.value;
    model.goToNextGreatestElongation();
    const next = model.civilTimeMsProperty.value;
    expect(next).toBeGreaterThan(initial);
    expect(model.snapshotProperty.value.elongationDeg).toBeGreaterThan(18);
    model.goToPreviousGreatestElongation();
    expect(model.civilTimeMsProperty.value).toBeLessThan(next);
    expect(model.snapshotProperty.value.elongationDeg).toBeGreaterThan(18);
  });

  it("never sticks on an event when stepping between greatest elongations", () => {
    const model = new MercurySystemModel();
    const toleranceMs = 60_000;
    for (let year = 1505; year < 2490; year += 8) {
      model.setCivilTimeMs(Date.UTC(year, (year * 7) % 12, 1));
      model.goToNextGreatestElongation();
      const first = model.civilTimeMsProperty.value;
      const { previous, next } = model.eventContextProperty.value;
      expect(Math.abs((previous?.timeMs ?? 0) - first), `listed as last, ${year}`).toBeLessThan(toleranceMs);
      expect(next?.kind).toMatch(/Conjunction$/);
      model.goToNextGreatestElongation();
      expect(model.civilTimeMsProperty.value - first).toBeGreaterThan(20 * MILLISECONDS_PER_DAY);
      model.goToPreviousGreatestElongation();
      expect(Math.abs(model.civilTimeMsProperty.value - first), `previous, ${year}`).toBeLessThan(toleranceMs);
    }
  });

  it("stays put when no greatest elongation is left in the supported dates", () => {
    const model = new MercurySystemModel();
    expect(model.hasNextGreatestElongationProperty.value).toBe(true);
    expect(model.hasPreviousGreatestElongationProperty.value).toBe(true);

    const late = Date.UTC(2500, 11, 26);
    model.setCivilTimeMs(late);
    expect(model.hasNextGreatestElongationProperty.value).toBe(false);
    model.goToNextGreatestElongation();
    expect(model.civilTimeMsProperty.value).toBe(late);
    // The last one in range is still reachable, and then has nothing after it.
    model.goToPreviousGreatestElongation();
    expect(model.civilTimeMsProperty.value).toBeLessThan(late);
    expect(model.hasNextGreatestElongationProperty.value).toBe(false);

    const early = Date.UTC(1500, 0, 6);
    model.setCivilTimeMs(early);
    expect(model.hasPreviousGreatestElongationProperty.value).toBe(false);
    model.goToPreviousGreatestElongation();
    expect(model.civilTimeMsProperty.value).toBe(early);
    model.goToNextGreatestElongation();
    expect(model.civilTimeMsProperty.value).toBeGreaterThan(early);
    expect(model.hasPreviousGreatestElongationProperty.value).toBe(false);
  });

  it("flags an event as current only near it while paused, whatever the rate", () => {
    const model = new MercurySystemModel();
    model.timeRateIndexProperty.value = TIME_RATE_INDEX_RANGE.max;
    model.setCivilTimeMs(Date.UTC(2024, 4, 25, 12));
    expect(model.currentEventProperty.value).toBeNull();
    model.goToPreviousGreatestElongation();
    expect(model.currentEventProperty.value?.kind).toBe("greatestWestern");
    model.jumpDays(1);
    expect(model.currentEventProperty.value?.kind).toBe("greatestWestern");
    model.jumpDays(1);
    expect(model.currentEventProperty.value).toBeNull();
  });

  it.each([1 / 60, 0.25])("holds a passed event briefly during fast playback (frames of %f s)", (dt) => {
    const model = new MercurySystemModel();
    model.setCivilTimeMs(Date.UTC(2024, 4, 9));
    model.goToNextGreatestElongation();
    model.jumpDays(-4);
    model.timeRateIndexProperty.value = TIME_RATE_INDEX_RANGE.max;
    model.timer.isPlayingProperty.value = true;
    const seen: boolean[] = [];
    for (let time = 0; time < 1; time += dt) {
      model.step(dt);
      seen.push(model.currentEventProperty.value !== null);
    }
    const shownSeconds = seen.filter(Boolean).length * dt;
    expect(shownSeconds).toBeGreaterThanOrEqual(EVENT_NOW_HOLD_SECONDS);
    expect(shownSeconds).toBeLessThan(EVENT_NOW_HOLD_SECONDS + 0.3);
    expect(seen.at(-1)).toBe(false);
  });

  it("drops a held event as soon as playback pauses away from it", () => {
    const model = new MercurySystemModel();
    model.goToNextGreatestElongation();
    model.timeRateIndexProperty.value = TIME_RATE_INDEX_RANGE.max;
    model.timer.isPlayingProperty.value = true;
    model.step(0.1);
    expect(model.currentEventProperty.value).not.toBeNull();
    model.timer.isPlayingProperty.value = false;
    expect(model.currentEventProperty.value).toBeNull();
  });

  it("reset restores the date, rate, and paused state", () => {
    const model = new MercurySystemModel();
    model.jumpDays(12);
    model.increaseTimeRate();
    model.timer.isPlayingProperty.value = true;
    model.reset();
    expect(model.civilTimeMsProperty.value).toBe(DEFAULT_CIVIL_TIME_MS);
    expect(model.timeRateDaysPerSecondProperty.value).toBe(1);
    expect(model.timer.isPlayingProperty.value).toBe(false);
  });

  it("walks the rate ladder across zero into reverse", () => {
    const model = new MercurySystemModel();
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) {
      model.decreaseTimeRate();
      seen.add(model.timeRateDaysPerSecondProperty.value);
    }
    expect(model.timeRateDaysPerSecondProperty.value).toBeLessThan(0);
    expect(seen.has(0)).toBe(false);
    model.timer.isPlayingProperty.value = true;
    model.step(0.1);
    expect(model.civilTimeMsProperty.value).toBeLessThan(DEFAULT_CIVIL_TIME_MS);
  });

  it("steps by solar and sidereal days", () => {
    const model = new MercurySystemModel();
    model.jumpSiderealDays(1);
    expect(model.civilTimeMsProperty.value).toBeCloseTo(DEFAULT_CIVIL_TIME_MS + MILLISECONDS_PER_SIDEREAL_DAY, 0);
    const before = model.snapshotProperty.value.localSiderealTimeHours;
    model.jumpSiderealDays(1);
    expect(model.snapshotProperty.value.localSiderealTimeHours).toBeCloseTo(before, 3);
    model.jumpDays(-1);
    expect(model.snapshotProperty.value.localSiderealTimeHours).not.toBeCloseTo(before, 2);
  });

  it("defaults to Berea and follows the location presets", () => {
    const model = new MercurySystemModel();
    expect(model.locationPresetProperty.value).toBe("berea");
    expect(model.latitudeProperty.value).toBe(BEREA_LATITUDE_DEG);
    const bereaAltitude = model.snapshotProperty.value.sun.altitudeDeg;

    model.locationPresetProperty.value = "sydney";
    expect(model.latitudeProperty.value).toBeCloseTo(-33.87, 2);
    expect(model.snapshotProperty.value.location.longitudeDeg).toBeCloseTo(151.21, 2);
    expect(model.snapshotProperty.value.sun.altitudeDeg).not.toBeCloseTo(bereaAltitude, 0);

    model.latitudeProperty.value = 10;
    expect(model.locationPresetProperty.value).toBe("custom");
    model.latitudeProperty.value = 0;
    model.longitudeProperty.value = 0;
    expect(model.locationPresetProperty.value).toBe("equator");

    model.reset();
    expect(model.locationPresetProperty.value).toBe("berea");
    expect(model.longitudeProperty.value).toBe(BEREA_LONGITUDE_DEG);
  });

  it("brackets the clock between the previous and next Mercury events", () => {
    const model = new MercurySystemModel();
    const { previous, next } = model.eventContextProperty.value;
    expect(previous?.timeMs).toBeLessThanOrEqual(DEFAULT_CIVIL_TIME_MS);
    expect(next?.timeMs).toBeGreaterThan(DEFAULT_CIVIL_TIME_MS);
    model.goToNextGreatestElongation();
    expect(model.eventContextProperty.value.previous?.kind).toMatch(/^greatest/);
  });
});

describe("PlanetariumModel playback", () => {
  it.each([1, 3, 10, 30, -10])("keeps the time of day fixed only above 1 day/s (rate %i)", (rate) => {
    const system = new MercurySystemModel();
    const planetarium = new PlanetariumModel(system);
    system.timeRateIndexProperty.value = TIME_RATE_DAYS_PER_SECOND.indexOf(rate as 1);
    system.timer.isPlayingProperty.value = true;
    let partialDays = 0;
    for (let frame = 0; frame < 121; frame++) {
      planetarium.step(1 / 60);
      const days = (system.civilTimeMsProperty.value - DEFAULT_CIVIL_TIME_MS) / MILLISECONDS_PER_DAY;
      partialDays += Number.isInteger(days) ? 0 : 1;
    }
    const elapsedDays = (system.civilTimeMsProperty.value - DEFAULT_CIVIL_TIME_MS) / MILLISECONDS_PER_DAY;
    expect(Math.abs(elapsedDays - (rate * 121) / 60)).toBeLessThan(1);
    expect(partialDays > 0).toBe(Math.abs(rate) === 1);
  });

  it("plays the Orbits screen smoothly at every rate", () => {
    const system = new MercurySystemModel();
    system.timeRateIndexProperty.value = TIME_RATE_INDEX_RANGE.max;
    system.timer.isPlayingProperty.value = true;
    new OrbitsModel(system).step(1 / 60);
    expect(system.civilTimeMsProperty.value).toBeCloseTo(DEFAULT_CIVIL_TIME_MS + 0.5 * MILLISECONDS_PER_DAY, 0);
  });
});

describe("PlanetariumModel camera", () => {
  it("dragging away from a followed body switches to a fixed look direction", () => {
    const planetarium = new PlanetariumModel(new MercurySystemModel());
    const sun = planetarium.getLookDirection();
    planetarium.panBy(10, 5);
    expect(planetarium.skyViewModeProperty.value).toBe("fixed");
    expect(planetarium.getLookDirection().azimuthDeg).toBeCloseTo((sun.azimuthDeg + 10) % 360, 6);
    expect(planetarium.getLookDirection().altitudeDeg).toBeCloseTo(sun.altitudeDeg + 5, 6);
    planetarium.panBy(0, 500);
    expect(planetarium.getLookDirection().altitudeDeg).toBeLessThan(90);
  });

  it("zooms within the field-of-view range and resets display options", () => {
    const planetarium = new PlanetariumModel(new MercurySystemModel());
    for (let i = 0; i < 50; i++) {
      planetarium.zoomIn();
    }
    expect(planetarium.fieldOfViewDegProperty.value).toBe(planetarium.fieldOfViewDegProperty.range.min);
    planetarium.showAtmosphereProperty.value = true;
    planetarium.showCardinalsProperty.value = false;
    planetarium.reset();
    expect(planetarium.fieldOfViewDegProperty.value).toBe(DEFAULT_FIELD_OF_VIEW_DEG);
    expect(planetarium.showAtmosphereProperty.value).toBe(false);
    expect(planetarium.showCardinalsProperty.value).toBe(true);
  });
});

describe("OrbitsModel", () => {
  it("shows the elongation angle by default and restores it on reset", () => {
    const orbits = new OrbitsModel(new MercurySystemModel());
    expect(orbits.showElongationProperty.value).toBe(true);
    orbits.showElongationProperty.value = false;
    orbits.reset();
    expect(orbits.showElongationProperty.value).toBe(true);
  });
});
