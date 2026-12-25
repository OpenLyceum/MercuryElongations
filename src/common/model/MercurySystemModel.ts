import { DerivedProperty, Multilink, NumberProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";
import {
  CIVIL_TIME_MS_RANGE,
  DEFAULT_TIME_RATE_INDEX,
  EVENT_MATCH_TOLERANCE_MS,
  EVENT_NOW_HOLD_SECONDS,
  EVENT_NOW_WINDOW_DAYS,
  LATITUDE_RANGE,
  LONGITUDE_RANGE,
  MAX_DIURNAL_RATE_DAYS_PER_SECOND,
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_SIDEREAL_DAY,
  TIME_RATE_DAYS_PER_SECOND,
  TIME_RATE_INDEX_RANGE,
} from "../../MercuryElongationsConstants.js";
import {
  resolveInitialCivilTimeMs,
  resolveInitialLatitudeDeg,
  resolveInitialLongitudeDeg,
} from "../../preferences/mercuryElongationsQueryParameters.js";
import { type MercurySnapshot, mercurySnapshot, type ObserverLocation } from "../astronomy/mercuryEphemeris.js";
import {
  crossedMercuryEvent,
  isSameMercuryEvent,
  type MercuryEvent,
  type MercuryEventContext,
  MercuryEventTimeline,
  nextGreatestElongationMs,
  previousGreatestElongationMs,
} from "../astronomy/mercuryEvents.js";
import { TimeModel } from "../TimeModel.js";
import { LOCATION_PRESET_COORDINATES, type LocationPreset, presetForLocation } from "./LocationPreset.js";

export class MercurySystemModel {
  public readonly timer = new TimeModel();
  public readonly civilTimeMsProperty = new NumberProperty(resolveInitialCivilTimeMs());
  public readonly timeRateIndexProperty = new NumberProperty(DEFAULT_TIME_RATE_INDEX, {
    range: TIME_RATE_INDEX_RANGE,
    numberType: "Integer",
  });
  public readonly timeRateDaysPerSecondProperty: TReadOnlyProperty<number>;

  /** Observer site (+N / +E degrees). Defaults to Berea, Kentucky. */
  public readonly latitudeProperty = new NumberProperty(resolveInitialLatitudeDeg(), { range: LATITUDE_RANGE });
  public readonly longitudeProperty = new NumberProperty(resolveInitialLongitudeDeg(), { range: LONGITUDE_RANGE });
  /** Named site matching the latitude/longitude, or "custom". Choosing a preset moves the observer. */
  public readonly locationPresetProperty: Property<LocationPreset>;
  public readonly locationProperty: TReadOnlyProperty<ObserverLocation>;

  public readonly snapshotProperty: TReadOnlyProperty<MercurySnapshot>;
  /** The conjunction or greatest elongation most recently passed, and the next one ahead. */
  public readonly eventContextProperty: TReadOnlyProperty<MercuryEventContext>;
  /**
   * The event happening now: the clock is within EVENT_NOW_WINDOW_DAYS of it or, during
   * playback, was within the last EVENT_NOW_HOLD_SECONDS of real time. Null otherwise.
   */
  public readonly currentEventProperty: TReadOnlyProperty<MercuryEvent | null>;
  private readonly writableCurrentEventProperty = new Property<MercuryEvent | null>(null, {
    valueComparisonStrategy: isSameMercuryEvent,
  });
  /** Real seconds left before a passed event stops being "now". */
  private currentEventHoldSeconds = 0;

  /** Whether a greatest elongation lies ahead of / behind the clock within the supported dates. */
  public readonly hasNextGreatestElongationProperty: TReadOnlyProperty<boolean>;
  public readonly hasPreviousGreatestElongationProperty: TReadOnlyProperty<boolean>;

  /** Playback time (days) not yet applied while advancing in whole solar days. */
  private pendingDays = 0;

  public constructor() {
    this.timeRateDaysPerSecondProperty = new DerivedProperty(
      [this.timeRateIndexProperty],
      (index) => TIME_RATE_DAYS_PER_SECOND[index] ?? 1,
    );

    this.locationProperty = new DerivedProperty(
      [this.latitudeProperty, this.longitudeProperty],
      (latitudeDeg, longitudeDeg) => ({ latitudeDeg, longitudeDeg }),
    );
    this.locationPresetProperty = new Property<LocationPreset>(presetForLocation(this.locationProperty.value));

    // Preset → coordinates, and hand-edited coordinates → matching preset (or "custom").
    let applyingPreset = false;
    this.locationPresetProperty.lazyLink((preset) => {
      const coordinates = preset === "custom" ? undefined : LOCATION_PRESET_COORDINATES.get(preset);
      if (coordinates) {
        applyingPreset = true;
        this.latitudeProperty.value = coordinates.latitudeDeg;
        this.longitudeProperty.value = coordinates.longitudeDeg;
        applyingPreset = false;
      }
    });
    this.locationProperty.lazyLink((location) => {
      if (!applyingPreset) {
        this.locationPresetProperty.value = presetForLocation(location);
      }
    });

    this.snapshotProperty = new DerivedProperty([this.civilTimeMsProperty, this.locationProperty], mercurySnapshot);

    const timeline = new MercuryEventTimeline();
    this.eventContextProperty = new DerivedProperty(
      [this.civilTimeMsProperty],
      (civilTimeMs) => timeline.contextAt(civilTimeMs),
      {
        valueComparisonStrategy: (a, b) =>
          isSameMercuryEvent(a.previous, b.previous) && isSameMercuryEvent(a.next, b.next),
      },
    );

    this.currentEventProperty = this.writableCurrentEventProperty;
    this.eventContextProperty.lazyLink((context, oldContext) => {
      // Catches an event that a long frame stepped right over.
      const crossed = this.timer.isPlayingProperty.value ? crossedMercuryEvent(oldContext, context) : null;
      if (crossed) {
        this.setCurrentEvent(crossed);
      }
    });
    Multilink.multilink(
      [this.civilTimeMsProperty, this.eventContextProperty, this.timer.isPlayingProperty],
      (civilTimeMs, context, isPlaying) => {
        const nearby = [context.previous, context.next]
          .filter((event) => event !== null)
          .map((event) => ({ event, distanceMs: Math.abs(event.timeMs - civilTimeMs) }))
          .filter(({ distanceMs }) => distanceMs <= EVENT_NOW_WINDOW_DAYS * MILLISECONDS_PER_DAY)
          .sort((a, b) => a.distanceMs - b.distanceMs)[0];
        if (nearby) {
          this.setCurrentEvent(nearby.event);
        } else if (!isPlaying) {
          this.writableCurrentEventProperty.value = null;
        }
      },
    );

    const lastGreatestMs = previousGreatestElongationMs(CIVIL_TIME_MS_RANGE.max) ?? CIVIL_TIME_MS_RANGE.min;
    const firstGreatestMs = nextGreatestElongationMs(CIVIL_TIME_MS_RANGE.min) ?? CIVIL_TIME_MS_RANGE.max;
    this.hasNextGreatestElongationProperty = new DerivedProperty(
      [this.civilTimeMsProperty],
      (civilTimeMs) => civilTimeMs < lastGreatestMs - EVENT_MATCH_TOLERANCE_MS,
    );
    this.hasPreviousGreatestElongationProperty = new DerivedProperty(
      [this.civilTimeMsProperty],
      (civilTimeMs) => civilTimeMs > firstGreatestMs + EVENT_MATCH_TOLERANCE_MS,
    );

    const clearPendingDays = (): void => {
      this.pendingDays = 0;
    };
    this.timer.isPlayingProperty.lazyLink(clearPendingDays);
    this.timeRateIndexProperty.lazyLink(clearPendingDays);
  }

  private setCurrentEvent(event: MercuryEvent): void {
    this.writableCurrentEventProperty.value = event;
    this.currentEventHoldSeconds = EVENT_NOW_HOLD_SECONDS;
  }

  public setCivilTimeMs(civilTimeMs: number): void {
    this.civilTimeMsProperty.value = CIVIL_TIME_MS_RANGE.constrainValue(civilTimeMs);
  }

  public setCivilTimeAndPause(civilTimeMs: number): void {
    this.timer.isPlayingProperty.value = false;
    this.setCivilTimeMs(civilTimeMs);
  }

  /** Steps by whole mean solar days: the Sun returns to (nearly) the same place in the sky. */
  public jumpDays(days: number): void {
    this.setCivilTimeAndPause(this.civilTimeMsProperty.value + days * MILLISECONDS_PER_DAY);
  }

  /** Steps by whole sidereal days: the stars return to the same place while the Sun drifts ~1° east. */
  public jumpSiderealDays(siderealDays: number): void {
    this.setCivilTimeAndPause(this.civilTimeMsProperty.value + siderealDays * MILLISECONDS_PER_SIDEREAL_DAY);
  }

  /** One notch slower on the rate ladder; past the slowest forward rate it crosses into reverse. */
  public decreaseTimeRate(): void {
    this.timeRateIndexProperty.value = Math.max(TIME_RATE_INDEX_RANGE.min, this.timeRateIndexProperty.value - 1);
  }

  /** One notch faster on the rate ladder (or back toward forward play from reverse). */
  public increaseTimeRate(): void {
    this.timeRateIndexProperty.value = Math.min(TIME_RATE_INDEX_RANGE.max, this.timeRateIndexProperty.value + 1);
  }

  /** Jumps to the next greatest elongation; does nothing when none lies within the supported dates. */
  public goToNextGreatestElongation(): void {
    this.goToEvent(nextGreatestElongationMs(this.civilTimeMsProperty.value));
  }

  /** Jumps to the previous greatest elongation; does nothing when none lies within the supported dates. */
  public goToPreviousGreatestElongation(): void {
    this.goToEvent(previousGreatestElongationMs(this.civilTimeMsProperty.value));
  }

  private goToEvent(eventMs: number | null): void {
    if (eventMs !== null) {
      this.setCivilTimeAndPause(eventMs);
    }
  }

  /**
   * Advances playback by `dt` real seconds.
   *
   * @param dt - real seconds
   * @param wholeDaysWhenFast - above MAX_DIURNAL_RATE_DAYS_PER_SECOND, advance only in whole
   *   solar days so the time of day stays fixed (the planetarium's sky would flash otherwise)
   */
  public step(dt: number, wholeDaysWhenFast = false): void {
    if (this.timer.isPlayingProperty.value) {
      const rate = this.timeRateDaysPerSecondProperty.value;
      let days = dt * rate;
      if (wholeDaysWhenFast && Math.abs(rate) > MAX_DIURNAL_RATE_DAYS_PER_SECOND) {
        this.pendingDays += days;
        days = Math.trunc(this.pendingDays);
        this.pendingDays -= days;
      }
      this.currentEventHoldSeconds -= dt;
      const next = this.civilTimeMsProperty.value + days * MILLISECONDS_PER_DAY;
      if (next <= CIVIL_TIME_MS_RANGE.min || next >= CIVIL_TIME_MS_RANGE.max) {
        this.timer.isPlayingProperty.value = false;
      }
      this.setCivilTimeMs(next);
      // Inside an event's window, a clock that moved has just renewed the hold.
      if (days !== 0 && this.currentEventHoldSeconds <= 0) {
        this.writableCurrentEventProperty.value = null;
      }
    }
  }

  public reset(): void {
    this.timer.reset();
    this.civilTimeMsProperty.reset();
    this.timeRateIndexProperty.reset();
    this.latitudeProperty.reset();
    this.longitudeProperty.reset();
  }
}
