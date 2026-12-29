/**
 * main.ts
 *
 * Entry point for the simulation. Initializes SceneryStack, creates the
 * screens, and starts the main event loop.
 *
 * !! CRITICAL IMPORT ORDER !!
 * brand.js MUST be the first import. Each module imports the next, so the import nesting is
 *
 *   main → brand → splash → assert → init
 *
 * and therefore the actual EXECUTION order (deepest import runs first) is the reverse:
 *
 *   init → assert → splash → brand → main
 *
 * SceneryStack requires this exact load order. Never reorder these imports.
 */

// brand.js MUST be first; importing it runs the whole chain (init→assert→splash→brand) before main.
import "./brand.js";

import { onReadyToLaunch, PreferencesModel, Sim } from "scenerystack/sim";
import { Tandem } from "scenerystack/tandem";
import { MercurySystemModel } from "./common/model/MercurySystemModel.js";
import { StringManager } from "./i18n/StringManager.js";
import MercuryElongationsColors from "./MercuryElongationsColors.js";
import { OrbitsScreen } from "./orbits/OrbitsScreen.js";
import { PlanetariumScreen } from "./planetarium/PlanetariumScreen.js";
import { MercuryElongationsPreferencesModel } from "./preferences/MercuryElongationsPreferencesModel.js";
import { MercuryElongationsPreferencesNode } from "./preferences/MercuryElongationsPreferencesNode.js";

onReadyToLaunch(() => {
  const stringManager = StringManager.getInstance();

  // Simulation-specific preferences (initial values from the query parameters).
  const simPreferences = new MercuryElongationsPreferencesModel(Tandem.ROOT.createTandem("preferences"));

  const system = new MercurySystemModel();

  const screens = [
    new PlanetariumScreen(system, simPreferences, {
      // The screen name Property updates automatically when the locale changes
      name: stringManager.getScreenNames().planetariumStringProperty,
      tandem: Tandem.ROOT.createTandem("planetariumScreen"),
      backgroundColorProperty: MercuryElongationsColors.backgroundColorProperty,
    }),
    new OrbitsScreen(system, {
      // The screen name Property updates automatically when the locale changes
      name: stringManager.getScreenNames().orbitsStringProperty,
      tandem: Tandem.ROOT.createTandem("orbitsScreen"),
      backgroundColorProperty: MercuryElongationsColors.backgroundColorProperty,
    }),
  ];

  const sim = new Sim(stringManager.getTitleStringProperty(), screens, {
    preferencesModel: new PreferencesModel({
      visualOptions: {
        // Adds a "Projector Mode" toggle in Preferences → Visual
        supportsProjectorMode: true,
        // Adds the Preferences → Visual toggle for mouse/touch hover highlights.
        // Keyboard focus highlights are always on. See Baton ACCESSIBILITY.md → Feature flags.
        supportsInteractiveHighlights: true,
      },
      simulationOptions: {
        customPreferences: [
          {
            createContent: (tandem: Tandem) => new MercuryElongationsPreferencesNode(simPreferences, tandem),
          },
        ],
      },
      localizationOptions: {
        // Adds a language picker in Preferences → Language
        supportsDynamicLocale: true,
      },
    }),

    // Shown in Help → About; see CREDITS.md.
    credits: {
      softwareDevelopment: "OpenLyceum",
      thanks: "Astronomy Engine (Don Cross); Natural Earth map data",
    },
  });

  sim.start();
});
