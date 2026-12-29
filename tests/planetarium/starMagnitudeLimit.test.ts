import { BooleanProperty, NumberProperty } from "scenerystack/axon";
import { type Node, Path } from "scenerystack/scenery";
import { describe, expect, it } from "vitest";
import { MercurySystemModel } from "../../src/common/model/MercurySystemModel.js";
import MercuryElongationsColors from "../../src/MercuryElongationsColors.js";
import { MERCURY_SKY_NODE_SETTINGS, STAR_MAGNITUDE_LIMIT_RANGE } from "../../src/MercuryElongationsConstants.js";
import { PlanetariumModel } from "../../src/planetarium/model/PlanetariumModel.js";
import { MercurySkyNode } from "../../src/planetarium/view/MercurySkyNode.js";
import { MercuryElongationsPreferencesModel } from "../../src/preferences/MercuryElongationsPreferencesModel.js";

/** Number of stars drawn, not counting their glows. */
function starsDrawn(sky: Node): number {
  const stars = sky.children.find(
    (node): node is Path =>
      node instanceof Path &&
      node.fill === MercuryElongationsColors.starColorProperty &&
      node.opacity === MERCURY_SKY_NODE_SETTINGS.STARS_PATH_OPACITY,
  );
  return stars?.shape?.subpaths.filter((subpath) => subpath.segments.length > 0).length ?? 0;
}

describe("star magnitude limit", () => {
  it("starts at the default within its range", () => {
    const { starMagnitudeLimitProperty } = new MercuryElongationsPreferencesModel();
    expect(starMagnitudeLimitProperty.value).toBe(MERCURY_SKY_NODE_SETTINGS.STAR_MAGNITUDE_LIMIT);
    expect(starMagnitudeLimitProperty.range).toBe(STAR_MAGNITUDE_LIMIT_RANGE);
  });

  it("redraws the sky at once with fewer stars for a brighter sky", () => {
    const model = new PlanetariumModel(new MercurySystemModel());
    model.showAtmosphereProperty.value = false;
    const limitProperty = new NumberProperty(5.4);
    const sky = new MercurySkyNode(model, 800, 600, limitProperty, new BooleanProperty(true));
    const dark = starsDrawn(sky);
    limitProperty.value = 3;
    const city = starsDrawn(sky);
    expect(city).toBeGreaterThan(0);
    expect(dark).toBeGreaterThan(5 * city);
    limitProperty.value = 5.4;
    expect(starsDrawn(sky)).toBe(dark);
  });
});
