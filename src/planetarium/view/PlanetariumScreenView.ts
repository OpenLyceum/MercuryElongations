import type { TReadOnlyProperty } from "scenerystack/axon";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { Rectangle } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/MercuryElongationsButtonOptions.js";
import { ObserverLocationPanel } from "../../common/view/ObserverLocationPanel.js";
import { TimeControlPanel } from "../../common/view/TimeControlPanel.js";
import MercuryElongationsColors from "../../MercuryElongationsColors.js";
import {
  PLANETARIUM_HEIGHT,
  PLANETARIUM_SCREEN_VIEW_SETTINGS,
  PLANETARIUM_WIDTH,
  SCREEN_VIEW_MARGIN,
} from "../../MercuryElongationsConstants.js";
import type { PlanetariumModel } from "../model/PlanetariumModel.js";
import { MercurySkyNode } from "./MercurySkyNode.js";
import { PlanetariumScreenSummaryContent } from "./PlanetariumScreenSummaryContent.js";
import { SkyViewControlPanel } from "./SkyViewControlPanel.js";

export type PlanetariumScreenViewOptions = ScreenViewOptions;

export class PlanetariumScreenView extends ScreenView {
  private readonly resetView: () => void;

  public constructor(
    model: PlanetariumModel,
    starMagnitudeLimitProperty: TReadOnlyProperty<number>,
    providedOptions?: PlanetariumScreenViewOptions,
  ) {
    const options = optionize<PlanetariumScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new PlanetariumScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);

    this.addChild(
      new Rectangle(0, 0, this.layoutBounds.width, this.layoutBounds.height, {
        fill: MercuryElongationsColors.backgroundColorProperty,
      }),
    );

    const sky = new MercurySkyNode(
      model,
      PLANETARIUM_WIDTH,
      PLANETARIUM_HEIGHT,
      starMagnitudeLimitProperty,
      this.visibleProperty,
    );
    sky.left = SCREEN_VIEW_MARGIN;
    sky.top = SCREEN_VIEW_MARGIN;
    this.addChild(sky);

    // Both overlay panels are collapsible so learners can clear the sky.
    const locationPanel = new ObserverLocationPanel(model.system, this, 232);
    locationPanel.left = sky.left + PLANETARIUM_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_LEFT_OFFSET;
    locationPanel.top = sky.top + PLANETARIUM_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_TOP_OFFSET;
    this.addChild(locationPanel);

    const skyViewControlPanel = new SkyViewControlPanel(model);
    skyViewControlPanel.boundsProperty.link(() => {
      skyViewControlPanel.right = sky.right - PLANETARIUM_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_RIGHT_OFFSET;
      skyViewControlPanel.top = sky.top + PLANETARIUM_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_TOP_OFFSET;
    });
    this.addChild(skyViewControlPanel);

    const timePanel = new TimeControlPanel(model.system);
    timePanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    timePanel.top = SCREEN_VIEW_MARGIN;
    this.addChild(timePanel);

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        model.reset();
        this.resetView();
      },
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });
    this.addChild(resetAllButton);
    // The sky goes under the "Play Area" heading and the panels under "Control
    // Area", so the screen reader's structure separates the two.
    this.pdomPlayAreaNode.pdomOrder = [sky];
    this.pdomControlAreaNode.pdomOrder = [locationPanel, skyViewControlPanel, timePanel, resetAllButton];

    this.resetView = () => {
      locationPanel.reset();
      skyViewControlPanel.reset();
    };
  }
}
