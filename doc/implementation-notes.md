# Mercury Elongations — Implementation Notes

See the [model](model.md) for the three different elongation measurements.

## Architecture

`src/main.ts` creates one `MercurySystemModel` and passes it into both `PlanetariumScreen` (`src/planetarium/`) and `OrbitsScreen` (`src/orbits/`). Each SceneryStack screen still owns its conventional model/view pair, but the wrappers reference the same session. Only the active screen is stepped, preventing double advancement while preserving time across navigation. `MercurySkyNode` also skips redrawing while its screen is hidden and catches up when it is shown.

The shared model owns playback, UTC milliseconds and observer coordinates.
`PlanetariumModel` owns camera and sky options. `OrbitsModel` owns the angle
toggle. Reset on either screen resets the shared session and that screen's
options. The initial `date`, `lat` and `lon` query values therefore also apply on
reset. Use a UTC timestamp with Z for reproducible `Date.parse` input.
The latitude and longitude bounds are ±90° and ±180° respectively. Overriding
longitude alone preserves the original opening UTC instant.

`starMagnitudeLimit` (1 to 5.8, default 5.4) is the magnitude of the faintest star drawn.
It is a preference (Preferences → Simulation), because the play area has no control for
it: it applies at once and Reset All leaves it alone. Star sizes do not depend on it, and
the Sun and Mercury are always drawn.

## Key design decisions

- `snapshotProperty` depends on both location and time. The preset guard prevents
  a partial coordinate update from writing “custom” back during a preset change.
  Local edits in `dateTime.ts` clip the day to the month and subtract the
  longitude offset before constraining UTC. Playback pauses at either bound.
  `LocalDateTimeControl` copies the model's answer back into its fields after every
  edit, so a constrained date never leaves them showing the rejected one.
- `PlanetariumModel.step` asks the shared model for whole-day steps above
  `MAX_DIURNAL_RATE_DAYS_PER_SECOND`. This keeps the sky within the WCAG 2.3.1 flash
  limit; do not drive the planetarium with fractional days at those rates.
- `SkyProjection.horizonY` gives the horizon in closed form at any camera altitude.
  The ground is filled below it, so the two cannot separate at a level view.
- `skyLabelBackingColorProperty` sits behind the sky labels while the atmosphere is
  drawn. `tests/planetarium/skyLabelContrast.test.ts` checks it in both profiles.
- `mercuryEphemeris.ts` builds the snapshot. Keep `TimeControlPanel` on
  `elongationDeg`, the sky label on `apparentAngularSeparationDeg` and the
  orbit label on the absolute wrapped difference of the two projected bearings.
- `MercuryOrbitNode` uses Astronomy Engine body identifiers and caches curves
  by UTC year. Each rebuild takes 180 intervals (181 points) centered on the
  triggering instant over 365.256 days for Earth and 87.969 for Mercury.
  Never use these paths to interpolate the moving markers.

## Event timing

`MercuryEventTimeline` in `mercuryEvents.ts` sorts `SearchMaxElongation` and
`SearchRelativeLongitude` results within ±150 days. It refreshes within 60 days
of either edge. Only the clock affects the event pair.

Searches started at different times return the same event a few milliseconds apart.
Compare events with `isSameMercuryEvent`, never by timestamp, and treat anything
within `EVENT_MATCH_TOLERANCE_MS` (one minute) as reached.

The jump buttons search independently. Next starts one minute ahead. Previous walks
forward from 200 days back and stops one minute short of the clock. Both pause, and
both do nothing when the event lies outside the supported dates.
`MercurySystemModel.currentEventProperty` is the event within 1.5 days of the clock.
During playback it is held for `EVENT_NOW_HOLD_SECONDS` of real time after that.

## Data maintenance

Refresh the star arrays from Zenith's `BrightStarCatalog.ts` and check the
separately stored count in `MercuryElongationsConstants.ts`. For the map,
regenerate the high-resolution polygons in RotatingSky with `npm run earth-shore`
and adapt the exports to `src/common/view/EarthShoreData.ts`.

## Accessibility

Arrows move the focused map pin by 5° or pan the focused sky, where +/− zoom.
The visible Orbits view announces crossings in either direction by matching
adjacent events during playback. Steps and jumps are announced by `TimeControlPanel`
on both screens instead, with the new date and elongation. Keep the one-shot `StringUtils.fillIn` call to
avoid accumulating a live string binding per crossing.

## Testing

`tests/common/model/MercurySystemModel.test.ts` exercises screen changes,
tracking, rate reversal and event jumps. Under `tests/common/astronomy/`,
the date tests cover local year spillover, ephemeris tests distinguish site
motion from geocentric elongation and event tests check the cycle and brackets.
Under `tests/planetarium/`, the projection tests compare the ground's edge with the
projected horizon. `tests/browser/` (run with `npx playwright test tests/browser`)
checks the date fields, zoom keys and announcements through the parallel DOM.
`tests/memory-leak.test.ts` drops each wrapper with the shared system still alive.
