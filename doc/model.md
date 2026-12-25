# Mercury Elongations — Model

Elongation measures the separation of Mercury and the Sun in the sky.
The [implementation notes](implementation-notes.md) explain the shared clock and event searches.

## Overview

**Planetarium** follows the Sun or Mercury, or holds a fixed horizon direction
after a drag. It opens centered on the Sun with a 72° horizontal field (10°–150°),
cardinals visible and atmosphere off. **Orbits** looks down on the ecliptic.
Students can jump to greatest elongation and switch screens at the same instant
to compare the sight lines with the apparent sky.

## Three angles at the same instant

| Display | What the angle measures |
|---|---|
| Time panel on either screen | Three-dimensional geocentric elongation from Astronomy Engine. Moving the observer leaves this value unchanged. |
| Planetarium arc | Separation of two apparent directions at the observing site. The curve follows the minor great circle in a stereographic view. |
| Orbits arc (initially visible) | Angle at Earth between the projected Earth–Sun and Earth–Mercury vectors. Both orbits use the same distance scale in AU. |

For the sky arc, with apparent altitudes *h* and azimuths *A*, the separation θ satisfies

```
cos θ = sin h₁ sin h₂ + cos h₁ cos h₂ cos(A₁ − A₂).
```

The Sun and Mercury use topocentric equatorial positions of date with aberration
and normal atmospheric refraction. Switching the atmosphere artwork off still
leaves refraction in those directions. Catalog stars rotate from J2000 to the true
equator of date and then into the local sky using local sidereal time, and are raised
by the same refraction, so Mercury keeps its place among them near the horizon.

## Historical clock

The user edits local mean solar time (LMT) at the observer's longitude (Berea by default). Longitude is east-positive, so

```text
LMT = UTC + longitude / 15 hours
```

At Berea (37.5687° N, 84.2963° W) the offset is about −5 h 37 min. The opening local time, 1600-01-01 12:00 LMT, therefore maps to about 17:37 UTC. The calendar is proleptic Gregorian and the supported UTC year range is 1500–2500, while the local-year spinner allows 1499–2501 so longitudes near ±180° can cross a UTC year boundary. Changing the observer keeps the UTC instant and re-labels it in the new local time.


Playback starts paused at a selected rate of one day per second. The available
rates in either direction are 1 or 6 hours and 1, 3, 10 or 30 days per second.
Above 1 day per second, Planetarium advances in whole solar days. The time of day
stays fixed, so the sky does not flash between day and night and Mercury's motion
from day to day is easier to follow. Orbits always advances smoothly.
The solar-day step advances 86,400 seconds. The sidereal step divides that by
1.00273790935, bringing the stars back to nearly the same directions.

## Events

A greatest eastern elongation (evening) is followed by inferior conjunction,
greatest western elongation (morning) and superior conjunction. Conjunctions
use Mercury's heliocentric longitude relative to Earth (0° and 180° respectively).
Mercury can lie above or below the ecliptic, so the geocentric separation at
conjunction can be nonzero. An event is named as happening "now" within 1.5 days of
it. During playback the name stays for another half second of real time, so it can be
read at high speeds. The jump buttons are disabled when no greatest elongation is left
within the supported dates.

## Simplifications and assumptions

- The observer is at sea level. Local mean time omits civil zones and daylight saving.
  The morning/evening classification does not guarantee visibility above the local horizon.
- Body symbols are enlarged. The orbit projection discards ecliptic height.
  The sampled curves are guides, while current positions come from the ephemeris.

## References

- [Astronomy Engine](https://github.com/cosinekitty/astronomy) (locked to 2.1.19)
  computes positions and events for the chosen date.
- The bundled NAAP skyMap028 catalog shared with Zenith contains 4,092 stars
  through magnitude 5.8. Eleven variable stars that the source lists at peak brightness,
  including T Coronae Borealis, are left out. The location map uses Natural Earth 1:110 million
  land polygons from RotatingSky. See [data maintenance](implementation-notes.md#data-maintenance).
