# Implementation notes

## Shared-screen architecture

```text
src/
  main.ts, brand.ts, splash.ts, assert.ts, init.ts
  MercuryElongationsColors.ts, MercuryElongationsConstants.ts, MercuryElongationsNamespace.ts
  i18n/StringManager.ts, strings_{en,es,fr}.json
  preferences/
    MercuryElongationsPreferencesModel.ts, MercuryElongationsPreferencesNode.ts
    mercuryElongationsQueryParameters.ts
  common/
    TimeModel.ts, MercuryElongations{AccordionBox,ButtonOptions,ControlOptions,HotkeyData,Panel,ScreenIcons}.ts
    astronomy/   dateTime.ts, mercuryEphemeris.ts, mercuryEvents.ts
    model/       MercurySystemModel.ts, LocationPreset.ts
    view/        LocalDateTimeControl.ts, TimeControlPanel.ts, ObserverLocationPanel.ts,
                 ObserverLocationNode.ts, EarthShoreData.ts, observerLocationName.ts
  planetarium/   PlanetariumScreen.ts, model/ (PlanetariumModel.ts, BrightStarCatalog.ts),
                 view/ (PlanetariumScreenView.ts, MercurySkyNode.ts, SkyViewControlPanel.ts, …)
  orbits/        OrbitsScreen.ts, model/ (OrbitsModel.ts),
                 view/ (OrbitsScreenView.ts, MercuryOrbitNode.ts, OrbitEventsPanel.ts, …)
```

`src/main.ts` creates one `MercurySystemModel` and passes it into both `PlanetariumScreen` (`src/planetarium/`) and `OrbitsScreen` (`src/orbits/`). Each SceneryStack screen still owns its conventional model/view pair, but the wrappers reference the same session. Only the active screen is stepped, preventing double advancement while preserving time across navigation.

- **Constants.** Physical/ephemeris constants and hoisted per-file `*_SETTINGS` tables live together in `src/MercuryElongationsConstants.ts`.
- **Clock.** `MercurySystemModel` composes the template-owned `TimeModel` (`src/common/TimeModel.ts`, options API).
- **Preferences & query parameters.** `src/preferences/MercuryElongationsPreferencesModel.ts` and `MercuryElongationsPreferencesNode.ts` wire the Preferences → Simulation tab as a titled `VBox` backed by the `preferences` i18n group (using `controlSurfaceTextColorProperty` for the always-light Preferences dialog). Startup query parameters (`?date=`, `?lat=`, `?lon=`) live in `src/preferences/mercuryElongationsQueryParameters.ts`.

## View performance

The instantaneous ephemeris is a `DerivedProperty` of civil time. Sky and body graphics update from that snapshot. Orbit curves require many ephemeris samples, so `MercuryOrbitNode` caches the last sampled UTC year and rebuilds the curves only when that year changes.

- Planetarium grid paths are rebuilt from lightweight horizon vectors.
- Orbit paths use 180 samples for each planet.
- The sky field of view is zoomable between 10° and 150° (default 72°).
- With the atmosphere on, the ground region is a fitted circle (the stereographic image of the horizon) and stars fade with the Sun's altitude; star paths are skipped entirely in full daylight.
- Conjunction / greatest-elongation searches are cached in a ±150-day window (`MercuryEventTimeline`).
- Scenery paths and body nodes are reused rather than replaced each frame.

## Controls

`LocalDateTimeControl` exposes year, month, day, and hour spinners in local mean solar time (editing keeps the current minute). Manual edits, solar- and sidereal-day steps, and greatest-elongation jumps pause playback. The rate ladder runs 1 h/s to 30 d/s in each direction with no zero, stepped by rewind/fast-forward buttons around play/pause (after Zenith). Reset All returns to the historical default, Berea, and pauses.

- Month and year changes update the allowed day range.
- The public `date` query parameter accepts ISO-8601 UTC dates from 1500 through 2500; `lat` / `lon` set the observer.
- The observer location panel (planetarium only, collapsed by default) has a preset combo box, a world map with a draggable pin (arrow keys nudge it 5° when focused), and latitude/longitude sliders; the time panel title names the site on both screens.
- Greatest-elongation buttons use Astronomy Engine's event search.
- Both control panels bind to the same Properties and therefore stay synchronized.

## Visual scale

Celestial body discs are intentionally exaggerated. The orbit view uses one shared AU-to-pixel scale for both planets. In Sun or Mercury view mode the camera follows that body, so both stay in view even below the horizon; dragging switches to a fixed look direction. Altitude readouts state the horizon status explicitly.

Projector mode changes every semantic color through `ProfileColorProperty`. Screen-selector icons are assembled from the same profile colors, so they remain legible in both themes.

## Object lifetime

`MercurySystemModel`, `PlanetariumModel`, `OrbitsModel` and both screen views are created once and
live as long as the sim, so their links and derived Properties are never unlinked and they have no
`dispose()`. `tests/memory-leak.test.ts` checks `TimeModel` (the one class with `dispose()`) via
`describeDisposalLeaks` (`idempotentDispose: true`), and checks `MercurySystemModel`, `OrbitsModel`,
and `PlanetariumModel` via create/drop + `forceGC` — including dropping each screen model while a
shared `MercurySystemModel` stays alive so screen models cannot be pinned by the shared system's
Properties. Nothing created per event or per frame may hold a link: the Orbits event announcement
fills its pattern with `StringUtils.fillIn` rather than creating a `PatternStringProperty` each time.

## Testing

Requires Node >= 26 (`engines.node` / `devEngines.runtime`); TypeScript tooling scripts run
natively with `node` instead of `tsx`.

- `npm test` (Vitest):
  - `tests/TimeModel.test.ts`
  - `tests/common/astronomy/dateTime.test.ts`
  - `tests/common/astronomy/mercuryEphemeris.test.ts`
  - `tests/common/astronomy/mercuryEvents.test.ts`
  - `tests/common/model/MercurySystemModel.test.ts`
  - `tests/memory-leak.test.ts` — WeakRef/GC regression suite (`TimeModel`, `MercurySystemModel`,
    `OrbitsModel`, `PlanetariumModel`)
- `npm run test:soak` — headless (`tests/soak/headless.soak.ts` via `npm run test:soak:headless`)
  and browser Reset-All (`tests/soak/browser.spec.ts` via `npm run test:soak:browser`) memory soaks
- `npm run test:fuzz` (`test:fuzz:quick`, `test:fuzz:long`) — Playwright fuzz smoke
  (`tests/fuzz/fuzz.spec.ts`)
- `npm run test:architecture` — Node test runner specs (`tests/architecture.node-test.ts`,
  `tests/biome-plugins.node-test.ts`)

CI gate: `npm run lint && npm run check && npm run check:architecture && npm run check:unused && npm run build && npm test`.
