import { DerivedProperty } from "scenerystack/axon";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { Rectangle } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { crossedMercuryEvent } from "../../common/astronomy/mercuryEvents.js";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/MercuryElongationsButtonOptions.js";
import { TimeControlPanel } from "../../common/view/TimeControlPanel.js";
import { StringManager } from "../../i18n/StringManager.js";
import MercuryElongationsColors from "../../MercuryElongationsColors.js";
import {
  ORBIT_VIEW_HEIGHT,
  ORBIT_VIEW_WIDTH,
  ORBITS_SCREEN_VIEW_SETTINGS,
  SCREEN_VIEW_MARGIN,
} from "../../MercuryElongationsConstants.js";
import type { OrbitsModel } from "../model/OrbitsModel.js";
import { MercuryOrbitNode } from "./MercuryOrbitNode.js";
import { allMercuryEventNameProperties, mercuryEventNameProperty, OrbitEventsPanel } from "./OrbitEventsPanel.js";
import { OrbitsScreenSummaryContent } from "./OrbitsScreenSummaryContent.js";

export type OrbitsScreenViewOptions = ScreenViewOptions;

export class OrbitsScreenView extends ScreenView {
  public constructor(model: OrbitsModel, providedOptions?: OrbitsScreenViewOptions) {
    const options = optionize<OrbitsScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new OrbitsScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);
    const system = model.system;

    this.addChild(
      new Rectangle(0, 0, this.layoutBounds.width, this.layoutBounds.height, {
        fill: MercuryElongationsColors.backgroundColorProperty,
      }),
    );

    const currentEventNameProperty = new DerivedProperty(
      [system.currentEventProperty, ...allMercuryEventNameProperties()],
      (event) => (event ? mercuryEventNameProperty(event.kind).value : null),
    );

    const orbits = new MercuryOrbitNode(model, currentEventNameProperty, ORBIT_VIEW_WIDTH, ORBIT_VIEW_HEIGHT);
    orbits.left = SCREEN_VIEW_MARGIN;
    orbits.top = SCREEN_VIEW_MARGIN;
    this.addChild(orbits);

    const eventsPanel = new OrbitEventsPanel(model, currentEventNameProperty, 216);
    eventsPanel.left = orbits.left + ORBITS_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_LEFT_OFFSET;
    eventsPanel.top = orbits.top + ORBITS_SCREEN_VIEW_SETTINGS.CONSTRUCTOR_TOP_OFFSET;
    this.addChild(eventsPanel);

    const timePanel = new TimeControlPanel(system);
    timePanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    timePanel.top = SCREEN_VIEW_MARGIN;
    this.addChild(timePanel);

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => model.reset(),
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });
    this.addChild(resetAllButton);
    // Every focusable item here is a control, so all of them go under the
    // "Control Area" heading rather than after both headings.
    this.pdomControlAreaNode.pdomOrder = [eventsPanel, timePanel, resetAllButton];

    // Announce each event as the clock passes through it (either direction).
    const eventPassedPattern = StringManager.getInstance().getCommonA11yStrings().eventPassedStringProperty;
    system.eventContextProperty.lazyLink((context, oldContext) => {
      const passed = crossedMercuryEvent(oldContext, context);
      // A step or jump made while paused has its own announcement, from the time panel.
      if (passed && system.timer.isPlayingProperty.value && this.isVisible()) {
        // Filled once with StringUtils rather than a new PatternStringProperty per
        // event, which would never be disposed and would pile up during playback.
        this.addAccessibleResponse(
          StringUtils.fillIn(eventPassedPattern.value, { event: mercuryEventNameProperty(passed.kind).value }),
        );
      }
    });
  }
}
