/**
 * MercuryElongationsPreferencesModel.ts
 *
 * Model for the simulation-specific preferences shown in Preferences →
 * Simulation. Each preference Property takes its initial value from the
 * corresponding query parameter in mercuryElongationsQueryParameters. Reset All leaves
 * preferences alone. The other query parameters only preset play-area controls.
 */

import { NumberProperty } from "scenerystack/axon";
import type { Tandem } from "scenerystack/tandem";
import { STAR_MAGNITUDE_LIMIT_RANGE } from "../MercuryElongationsConstants.js";
import MercuryElongationsNamespace from "../MercuryElongationsNamespace.js";
import { resolveInitialStarMagnitudeLimit } from "./mercuryElongationsQueryParameters.js";

export class MercuryElongationsPreferencesModel {
  /** Magnitude of the faintest star drawn on the Planetarium screen. */
  public readonly starMagnitudeLimitProperty: NumberProperty;

  public constructor(tandem?: Tandem) {
    this.starMagnitudeLimitProperty = new NumberProperty(resolveInitialStarMagnitudeLimit(), {
      range: STAR_MAGNITUDE_LIMIT_RANGE,
      ...(tandem && { tandem: tandem.createTandem("starMagnitudeLimitProperty") }),
    });
  }

  public reset(): void {
    this.starMagnitudeLimitProperty.reset();
  }
}

MercuryElongationsNamespace.register("MercuryElongationsPreferencesModel", MercuryElongationsPreferencesModel);
