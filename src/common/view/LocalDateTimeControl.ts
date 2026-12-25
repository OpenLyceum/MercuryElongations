import { Multilink, NumberProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { GridBox, HBox, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { NumberSpinner } from "scenerystack/sun";
import { StringManager } from "../../i18n/StringManager.js";
import MercuryElongationsColors from "../../MercuryElongationsColors.js";
import {
  CIVIL_DAY_RANGE,
  CIVIL_HOUR_RANGE,
  CIVIL_MONTH_RANGE,
  CONTROL_FONT_SIZE,
  LOCAL_DATE_TIME_CONTROL_SETTINGS,
  LOCAL_YEAR_RANGE,
} from "../../MercuryElongationsConstants.js";
import { civilTimeToLocalParts, daysInMonth, localPartsToCivilTime } from "../astronomy/dateTime.js";
import { FLAT_RECTANGULAR_BUTTON_OPTIONS } from "../MercuryElongationsButtonOptions.js";
import type { MercurySystemModel } from "../model/MercurySystemModel.js";

/**
 * Year / month / day / hour spinners in local mean solar time at the observer's
 * longitude (Zenith-style 2×2 grid). Editing a field keeps the current minute.
 */
export class LocalDateTimeControl extends GridBox {
  public constructor(model: MercurySystemModel) {
    const controls = StringManager.getInstance().getControlStrings();
    const a11y = StringManager.getInstance().getCommonA11yStrings().controls;
    const localParts = () => civilTimeToLocalParts(model.civilTimeMsProperty.value, model.longitudeProperty.value);
    const initial = localParts();
    // Writing a field can move the others (the day clips to the month, the model clamps to its
    // date range), and those changes come back while the edited field is still notifying.
    const field = (value: number, range: Range): NumberProperty =>
      new NumberProperty(value, { range, numberType: "Integer", reentrant: true });
    const yearProperty = field(initial.year, LOCAL_YEAR_RANGE);
    const monthProperty = field(initial.month, CIVIL_MONTH_RANGE);
    const dayProperty = field(initial.day, CIVIL_DAY_RANGE);
    const hourProperty = field(initial.hour, CIVIL_HOUR_RANGE);
    const dayRangeProperty = new Property(new Range(1, daysInMonth(initial.year, initial.month)));

    let syncingFromModel = false;
    // The UTC instant is authoritative; changing longitude re-labels it in the new local time.
    const syncFromModel = (): void => {
      syncingFromModel = true;
      const parts = localParts();
      // Widen the day range first so no intermediate state has the day outside it.
      dayRangeProperty.value = CIVIL_DAY_RANGE;
      yearProperty.value = parts.year;
      monthProperty.value = parts.month;
      dayProperty.value = parts.day;
      hourProperty.value = parts.hour;
      dayRangeProperty.value = new Range(1, daysInMonth(parts.year, parts.month));
      syncingFromModel = false;
    };
    const pushToModel = (): void => {
      const current = localParts();
      const isInSync =
        yearProperty.value === current.year &&
        monthProperty.value === current.month &&
        dayProperty.value === current.day &&
        hourProperty.value === current.hour;
      if (syncingFromModel || isInSync) {
        return;
      }
      model.setCivilTimeAndPause(
        localPartsToCivilTime(
          {
            year: yearProperty.value,
            month: monthProperty.value,
            day: Math.min(dayProperty.value, daysInMonth(yearProperty.value, monthProperty.value)),
            hour: hourProperty.value,
            minute: current.minute,
          },
          model.longitudeProperty.value,
        ),
      );
      // The model may have limited the date, possibly to the instant it already had, which
      // notifies no one, so always copy its answer back.
      syncFromModel();
    };
    for (const property of [yearProperty, monthProperty, dayProperty, hourProperty]) {
      property.lazyLink(pushToModel);
    }
    Multilink.multilink([model.civilTimeMsProperty, model.longitudeProperty], syncFromModel);

    const titled = (
      titleProperty: TReadOnlyProperty<string>,
      numberProperty: NumberProperty,
      rangeProperty: TReadOnlyProperty<Range>,
      accessibleName: TReadOnlyProperty<string>,
    ): HBox =>
      new HBox({
        spacing: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_SPACING,
        children: [
          new Text(titleProperty, {
            font: new PhetFont(CONTROL_FONT_SIZE),
            fill: MercuryElongationsColors.textColorProperty,
            maxWidth: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_MAX_WIDTH,
          }),
          new NumberSpinner(numberProperty, rangeProperty, {
            arrowsPosition: "leftRight",
            arrowsScale: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_ARROWS_SCALE,
            xSpacing: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_SPACING,
            arrowButtonOptions: FLAT_RECTANGULAR_BUTTON_OPTIONS,
            numberDisplayOptions: {
              decimalPlaces: 0,
              textOptions: { font: new PhetFont(CONTROL_FONT_SIZE) },
              xMargin: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_VALUE_X_MARGIN,
            },
            accessibleName,
          }),
        ],
      });

    super({
      rows: [
        [
          titled(controls.yearStringProperty, yearProperty, yearProperty.rangeProperty, a11y.yearStringProperty),
          titled(controls.monthStringProperty, monthProperty, monthProperty.rangeProperty, a11y.monthStringProperty),
        ],
        [
          titled(controls.dayStringProperty, dayProperty, dayRangeProperty, a11y.dayStringProperty),
          titled(controls.hourStringProperty, hourProperty, hourProperty.rangeProperty, a11y.hourStringProperty),
        ],
      ],
      xSpacing: LOCAL_DATE_TIME_CONTROL_SETTINGS.CONSTRUCTOR_X_SPACING,
      ySpacing: LOCAL_DATE_TIME_CONTROL_SETTINGS.CONSTRUCTOR_Y_SPACING,
      xAlign: "right",
    });
  }
}
