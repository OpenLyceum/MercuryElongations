# Mercury Elongations — Implementation Notes

See the [model](model.md) for the three different elongation measurements.

## Architecture

`src/main.ts` creates one `MercurySystemModel` and passes it into both `PlanetariumScreen` (`src/planetarium/`) and `OrbitsScreen` (`src/orbits/`). Each SceneryStack screen still owns its conventional model/view pair, but the wrappers reference the same session. Only the active screen is stepped, preventing double advancement while preserving time across navigation.

The shared model owns playback, UTC milliseconds and observer coordinates.
`PlanetariumModel` owns camera and sky options. `OrbitsModel` owns the angle
toggle. Reset on either screen resets the shared session and that screen's
options. The initial `date`, `lat` and `lon` query values therefore also apply on
reset. Use a UTC timestamp with Z for reproducible `Date.parse` input.
The latitude and longitude bounds are ±90° and ±180° respectively. Overriding
longitude alone preserves the original opening UTC instant.

## Key design decisions

- `snapshotProperty` depends on both location and time. The preset guard prevents
  a partial coordinate update from writing “custom” back during a preset change.
  Local edits in `dateTime.ts` clip the day to the month and subtract the
  longitude offset before constraining UTC. Playback pauses at either bound.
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
of either edge. Only the clock affects the event pair. An exact hit counts
as previous. The comparison checks timestamps so normal frames need no
new announcement.

`MercurySystemModel` searches independently for the jump buttons. Next starts
one minute ahead. Previous walks forward from 200 days back. Both pause.
`OrbitsScreenView` highlights the nearest event within max(1.5, 0.75 × |rate|)
days, with rate in days per second. This tolerance is only for display.

## Data maintenance

Refresh the star arrays from Zenith's `BrightStarCatalog.ts` and check the
separately stored count in `MercuryElongationsConstants.ts`. For the map,
regenerate the high-resolution polygons in RotatingSky with `npm run earth-shore`
and adapt the exports to `src/common/view/EarthShoreData.ts`.

## Accessibility

Arrows move the focused map pin by 5° or pan the focused sky, where +/− zoom.
The visible Orbits view announces crossings in either direction by matching
adjacent event timestamps. Keep the one-shot `StringUtils.fillIn` call to
avoid accumulating a live string binding per crossing.

## Testing

`tests/common/model/MercurySystemModel.test.ts` exercises screen changes,
tracking, rate reversal and event jumps. Under `tests/common/astronomy/`,
the date tests cover local year spillover, ephemeris tests distinguish site
motion from geocentric elongation and event tests check the cycle and brackets.
`tests/memory-leak.test.ts` drops each wrapper with the shared system still alive.
