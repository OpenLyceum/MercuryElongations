import { Body, Elongation, SearchMaxElongation, SearchRelativeLongitude } from "astronomy-engine";
import {
  CIVIL_TIME_MS_RANGE,
  EVENT_MATCH_TOLERANCE_MS,
  GREATEST_ELONGATION_SEARCH_SETTINGS,
  MILLISECONDS_PER_DAY,
} from "../../MercuryElongationsConstants.js";

/**
 * Configurations of Mercury as seen from Earth. For an inferior planet, a heliocentric
 * relative longitude of 0° is inferior conjunction and 180° is superior conjunction.
 */
export type MercuryEventKind = "inferiorConjunction" | "superiorConjunction" | "greatestEastern" | "greatestWestern";

export type MercuryEvent = {
  kind: MercuryEventKind;
  timeMs: number;
  elongationDeg: number;
};

export type MercuryEventContext = {
  previous: MercuryEvent | null;
  next: MercuryEvent | null;
};

/** True when two search results are the same event, allowing for the searches' millisecond noise. */
export const isSameMercuryEvent = (a: MercuryEvent | null, b: MercuryEvent | null): boolean =>
  a === b ||
  (a !== null && b !== null && a.kind === b.kind && Math.abs(a.timeMs - b.timeMs) < EVENT_MATCH_TOLERANCE_MS);

/** The event the clock crossed, in either direction, between two adjacent contexts; null if none. */
export const crossedMercuryEvent = (from: MercuryEventContext, to: MercuryEventContext): MercuryEvent | null => {
  if (to.previous && isSameMercuryEvent(to.previous, from.next)) {
    return to.previous;
  }
  return to.next && isSameMercuryEvent(to.next, from.previous) ? to.next : null;
};

const searchGreatestElongationMs = (startMs: number): number =>
  SearchMaxElongation(Body.Mercury, new Date(startMs)).time.date.getTime();

/** Time of the first greatest elongation after `timeMs`, or null when it lies outside the supported dates. */
export const nextGreatestElongationMs = (timeMs: number): number | null => {
  // Starting a little ahead skips the event the clock is on.
  const nextMs = searchGreatestElongationMs(timeMs + EVENT_MATCH_TOLERANCE_MS);
  return CIVIL_TIME_MS_RANGE.contains(nextMs) ? nextMs : null;
};

/** Time of the last greatest elongation before `timeMs`, or null when it lies outside the supported dates. */
export const previousGreatestElongationMs = (timeMs: number): number | null => {
  const { PREVIOUS_EVENT_LOOKBACK_DAYS, PREVIOUS_EVENT_MAX_STEPS } = GREATEST_ELONGATION_SEARCH_SETTINGS;
  let previousMs = searchGreatestElongationMs(timeMs - PREVIOUS_EVENT_LOOKBACK_DAYS * MILLISECONDS_PER_DAY);
  for (let index = 0; index < PREVIOUS_EVENT_MAX_STEPS; index++) {
    const nextMs = searchGreatestElongationMs(previousMs + MILLISECONDS_PER_DAY);
    if (nextMs >= timeMs - EVENT_MATCH_TOLERANCE_MS) {
      break;
    }
    previousMs = nextMs;
  }
  return CIVIL_TIME_MS_RANGE.contains(previousMs) ? previousMs : null;
};

/**
 * All conjunctions and greatest elongations in [startMs, endMs), sorted by time.
 * @internal Exported for unit tests; not part of the application API.
 */
export const findMercuryEvents = (startMs: number, endMs: number): MercuryEvent[] => {
  const events: MercuryEvent[] = [];

  let searchMs = startMs;
  for (;;) {
    const max = SearchMaxElongation(Body.Mercury, new Date(searchMs));
    const timeMs = max.time.date.getTime();
    if (timeMs >= endMs) {
      break;
    }
    events.push({
      kind: max.visibility === "evening" ? "greatestEastern" : "greatestWestern",
      timeMs,
      elongationDeg: max.elongation,
    });
    searchMs = timeMs + MILLISECONDS_PER_DAY;
  }

  const conjunctions: [number, MercuryEventKind][] = [
    [0, "inferiorConjunction"],
    [180, "superiorConjunction"],
  ];
  for (const [relativeLongitudeDeg, kind] of conjunctions) {
    searchMs = startMs;
    for (;;) {
      const date = SearchRelativeLongitude(Body.Mercury, relativeLongitudeDeg, new Date(searchMs)).date;
      const timeMs = date.getTime();
      if (timeMs >= endMs) {
        break;
      }
      events.push({ kind, timeMs, elongationDeg: Elongation(Body.Mercury, date).elongation });
      searchMs = timeMs + MILLISECONDS_PER_DAY;
    }
  }

  return events.sort((a, b) => a.timeMs - b.timeMs);
};

/** Half-width of the cached event window. Mercury's synodic period is ~116 days. */
const WINDOW_HALF_WIDTH_MS = 150 * MILLISECONDS_PER_DAY;
/** Refill the cache once the clock gets this close to either end of it. */
const WINDOW_REFRESH_MARGIN_MS = 60 * MILLISECONDS_PER_DAY;

/**
 * Caches the events around the clock so animation frames only do a lookup;
 * the ephemeris searches rerun only when the clock nears the edge of the window.
 */
export class MercuryEventTimeline {
  private events: MercuryEvent[] = [];
  private windowStartMs = Number.NaN;
  private windowEndMs = Number.NaN;

  /**
   * The most recent event at or before `timeMs` and the first one after it. An event within
   * the match tolerance ahead already counts as reached, so jumping to one lists it as previous.
   */
  public contextAt(timeMs: number): MercuryEventContext {
    if (
      !(
        timeMs - this.windowStartMs >= WINDOW_REFRESH_MARGIN_MS && this.windowEndMs - timeMs >= WINDOW_REFRESH_MARGIN_MS
      )
    ) {
      this.windowStartMs = timeMs - WINDOW_HALF_WIDTH_MS;
      this.windowEndMs = timeMs + WINDOW_HALF_WIDTH_MS;
      this.events = findMercuryEvents(this.windowStartMs, this.windowEndMs);
    }
    const nextIndex = this.events.findIndex((event) => event.timeMs > timeMs + EVENT_MATCH_TOLERANCE_MS);
    const previousIndex = (nextIndex < 0 ? this.events.length : nextIndex) - 1;
    return {
      previous: this.events[previousIndex] ?? null,
      next: nextIndex < 0 ? null : (this.events[nextIndex] ?? null),
    };
  }
}
