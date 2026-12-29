/**
 * MercuryElongationsPreferencesNode.ts
 *
 * Custom preferences UI shown in Preferences → Simulation. Controls are bound to
 * MercuryElongationsPreferencesModel Properties (initial values from query parameters).
 */

import { roundToInterval } from "scenerystack/dot";
import { RichText, Text, VBox } from "scenerystack/scenery";
import { NumberControl, PhetFont } from "scenerystack/scenery-phet";
import type { Tandem } from "scenerystack/tandem";
import { StringManager } from "../i18n/StringManager.js";
import MercuryElongationsColors from "../MercuryElongationsColors.js";
import {
  MERCURY_ELONGATIONS_PREFERENCES_NODE_SETTINGS,
  STAR_MAGNITUDE_LIMIT_RANGE,
  STAR_MAGNITUDE_LIMIT_STEP,
} from "../MercuryElongationsConstants.js";
import MercuryElongationsNamespace from "../MercuryElongationsNamespace.js";
import type { MercuryElongationsPreferencesModel } from "./MercuryElongationsPreferencesModel.js";

const SETTINGS = MERCURY_ELONGATIONS_PREFERENCES_NODE_SETTINGS;

/** Preferences dialog content sits on a light background regardless of color profile. */
const PREFERENCES_TEXT_FILL = MercuryElongationsColors.controlSurfaceTextColorProperty;

export class MercuryElongationsPreferencesNode extends VBox {
  public constructor(preferencesModel: MercuryElongationsPreferencesModel, tandem?: Tandem) {
    const prefStrings = StringManager.getInstance().getPreferences();

    const header = new Text(prefStrings.titleStringProperty, {
      font: new PhetFont({ size: SETTINGS.HEADER_FONT_SIZE, weight: "bold" }),
      fill: PREFERENCES_TEXT_FILL,
    });

    const starMagnitudeLimitControl = new NumberControl(
      prefStrings.starMagnitudeLimitStringProperty,
      preferencesModel.starMagnitudeLimitProperty,
      STAR_MAGNITUDE_LIMIT_RANGE,
      {
        delta: STAR_MAGNITUDE_LIMIT_STEP,
        numberDisplayOptions: { decimalPlaces: 1 },
        titleNodeOptions: {
          font: new PhetFont(SETTINGS.LABEL_FONT_SIZE),
          fill: PREFERENCES_TEXT_FILL,
          maxWidth: SETTINGS.TITLE_MAX_WIDTH,
        },
        sliderOptions: {
          constrainValue: (value: number) => roundToInterval(value, STAR_MAGNITUDE_LIMIT_STEP),
          keyboardStep: SETTINGS.KEYBOARD_STEP,
          shiftKeyboardStep: STAR_MAGNITUDE_LIMIT_STEP,
          pageKeyboardStep: SETTINGS.PAGE_KEYBOARD_STEP,
        },
        arrowButtonOptions: { scale: SETTINGS.ARROW_BUTTON_SCALE },
        layoutFunction: NumberControl.createLayoutFunction4({ sliderPadding: SETTINGS.SLIDER_PADDING }),
        accessibleName: prefStrings.starMagnitudeLimitStringProperty,
        accessibleHelpText: prefStrings.starMagnitudeLimitDescriptionStringProperty,
        ...(tandem && { tandem: tandem.createTandem("starMagnitudeLimitControl") }),
      },
    );

    const description = new RichText(prefStrings.starMagnitudeLimitDescriptionStringProperty, {
      font: new PhetFont(SETTINGS.DESCRIPTION_FONT_SIZE),
      fill: PREFERENCES_TEXT_FILL,
      lineWrap: SETTINGS.DESCRIPTION_LINE_WRAP,
      // Clear of the focus highlight around the slider.
      layoutOptions: { topMargin: SETTINGS.DESCRIPTION_TOP_MARGIN },
    });

    super({
      align: "left",
      spacing: SETTINGS.CONSTRUCTOR_SPACING,
      children: [header, starMagnitudeLimitControl, description],
    });
  }
}

MercuryElongationsNamespace.register("MercuryElongationsPreferencesNode", MercuryElongationsPreferencesNode);
