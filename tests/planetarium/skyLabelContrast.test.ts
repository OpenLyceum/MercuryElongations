import { Color, colorProfileProperty } from "scenerystack/scenery";
import { afterEach, describe, expect, it } from "vitest";
import MercuryElongationsColors from "../../src/MercuryElongationsColors.js";

const MINIMUM_TEXT_CONTRAST = 4.5;

/** WCAG relative luminance contrast. */
const contrastRatio = (a: Color, b: Color): number => {
  const luminance = (color: Color): number => {
    const linear = (channel: number): number => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(color.red) + 0.7152 * linear(color.green) + 0.0722 * linear(color.blue);
  };
  const values = [luminance(a), luminance(b)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
};

/** The label backing composited over a sky or ground color. */
const overBackdrop = (backing: Color, backdrop: Color): Color =>
  Color.interpolateRGBA(backdrop, backing.withAlpha(1), backing.alpha);

describe("sky label contrast with the atmosphere on", () => {
  afterEach(() => {
    colorProfileProperty.reset();
  });

  it.each(["default", "projector"])("keeps every label readable over every sky and ground color (%s)", (profile) => {
    colorProfileProperty.value = profile;
    const colors = MercuryElongationsColors;
    const backing = colors.skyLabelBackingColorProperty.value;
    for (const backdrop of [
      colors.skyZenithColorProperty,
      colors.skyHorizonColorProperty,
      colors.skyDayZenithColorProperty,
      colors.skyDayHorizonColorProperty,
      colors.skyTwilightHorizonColorProperty,
      colors.groundColorProperty,
      colors.groundDayColorProperty,
    ]) {
      const background = overBackdrop(backing, backdrop.value);
      for (const text of [
        colors.textColorProperty,
        colors.mutedTextColorProperty,
        colors.elongationColorProperty,
        colors.horizonColorProperty,
      ]) {
        expect(
          contrastRatio(text.value, background),
          `${text.value.toCSS()} on ${background.toCSS()}`,
        ).toBeGreaterThanOrEqual(MINIMUM_TEXT_CONTRAST);
      }
    }
  });
});
