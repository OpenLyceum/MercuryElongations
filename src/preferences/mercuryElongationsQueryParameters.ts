/**
 * mercuryElongationsQueryParameters.ts
 *
 * Sim-specific startup query parameters. This is the single place where every
 * sim-specific query parameter is declared and documented. Public-facing
 * parameters (intended for end users / sharing links) must set `public: true`.
 *
 * ── How to add a query parameter ──────────────────────────────────────────────
 * 1. Add an entry below with a `type`, `defaultValue`, and (if user-facing)
 *    `public: true`. Add `isValidValue` to bound numeric ranges.
 * 2. If it should also be user-editable at runtime, add a Preferences → Simulation
 *    control that initializes from this query parameter.
 *
 * Usage: append e.g. `?date=2024-06-21&lat=37.57` to the sim URL.
 */

import { logGlobal } from "scenerystack/phet-core";
import { QueryStringMachine } from "scenerystack/query-string-machine";
import {
  BEREA_LATITUDE_DEG,
  BEREA_LONGITUDE_DEG,
  CIVIL_TIME_MS_RANGE,
  DEFAULT_CIVIL_TIME_MS,
  LATITUDE_RANGE,
  LONGITUDE_RANGE,
  MERCURY_SKY_NODE_SETTINGS,
  STAR_MAGNITUDE_LIMIT_RANGE,
} from "../MercuryElongationsConstants.js";
import MercuryElongationsNamespace from "../MercuryElongationsNamespace.js";

function parseDateQueryParameter(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) || !CIVIL_TIME_MS_RANGE.contains(parsed) ? null : parsed;
}

const mercuryElongationsQueryParameters = QueryStringMachine.getAll({
  date: {
    type: "string",
    defaultValue: "",
    isValidValue: (value: string | null) => value === null || value === "" || parseDateQueryParameter(value) !== null,
    public: true,
  },
  /** Observer latitude in degrees (+N). Defaults to Berea, Kentucky. */
  lat: {
    type: "number",
    defaultValue: BEREA_LATITUDE_DEG,
    isValidValue: (value: number) => LATITUDE_RANGE.contains(value),
    public: true,
  },
  /** Observer longitude in degrees (+E). Defaults to Berea, Kentucky. */
  lon: {
    type: "number",
    defaultValue: BEREA_LONGITUDE_DEG,
    isValidValue: (value: number) => LONGITUDE_RANGE.contains(value),
    public: true,
  },
  /**
   * Magnitude of the faintest star drawn on the Planetarium screen. The default
   * shows a fairly dark sky. A lower value imitates light pollution (about 3 for
   * a bright city), which shows why Mercury, at its brightest, survives a city sky that
   * hides most stars. Mercury itself is always drawn. Also in Preferences →
   * Simulation, since the play area has no control for it.
   */
  starMagnitudeLimit: {
    type: "number",
    defaultValue: MERCURY_SKY_NODE_SETTINGS.STAR_MAGNITUDE_LIMIT,
    isValidValue: (value: number) => STAR_MAGNITUDE_LIMIT_RANGE.contains(value),
    public: true,
  },
});

export const resolveInitialLatitudeDeg = (): number => mercuryElongationsQueryParameters.lat;
export const resolveInitialLongitudeDeg = (): number => mercuryElongationsQueryParameters.lon;

export const resolveInitialStarMagnitudeLimit = (): number => mercuryElongationsQueryParameters.starMagnitudeLimit;

export const resolveInitialCivilTimeMs = (): number =>
  parseDateQueryParameter(mercuryElongationsQueryParameters.date) ?? DEFAULT_CIVIL_TIME_MS;

MercuryElongationsNamespace.register("mercuryElongationsQueryParameters", mercuryElongationsQueryParameters);

// Log query parameters (for the console / PhET-iO).
logGlobal("phet.chipper.queryParameters");
