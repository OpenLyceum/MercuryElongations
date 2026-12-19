import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { formatLocalDateTime } from "../../common/astronomy/dateTime.js";
import { createObserverLocationNameProperty } from "../../common/view/observerLocationName.js";
import { StringManager } from "../../i18n/StringManager.js";
import { ORBITS_SCREEN_SUMMARY_CONTENT_SETTINGS } from "../../MercuryElongationsConstants.js";
import type { OrbitsModel } from "../model/OrbitsModel.js";

export class OrbitsScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: OrbitsModel) {
    const strings = StringManager.getInstance();
    const a11y = strings.getOrbitsA11yStrings();
    const labels = strings.getLabelStrings();
    const patterns = strings.getPatternStrings();
    const directionProperty = new DerivedProperty(
      [model.system.snapshotProperty, labels.eastStringProperty, labels.westStringProperty],
      (snapshot, east, west) => (snapshot.direction === "east" ? east : west),
    );
    const detailsProperty = new PatternStringProperty(
      patterns.detailsStringProperty,
      {
        date: new DerivedProperty(
          [model.system.civilTimeMsProperty, model.system.longitudeProperty],
          formatLocalDateTime,
        ),
        location: createObserverLocationNameProperty(model.system),
        angle: new DerivedProperty([model.system.snapshotProperty], (snapshot) => snapshot.elongationDeg),
        direction: directionProperty,
      },
      { decimalPlaces: ORBITS_SCREEN_SUMMARY_CONTENT_SETTINGS.DETAILS_DECIMAL_PLACES },
    );
    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: detailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });
  }
}
