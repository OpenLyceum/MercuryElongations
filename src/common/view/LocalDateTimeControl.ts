import { Multilink, NumberProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { GridBox } from "scenerystack/scenery";
import { NumberControl, PhetFont } from "scenerystack/scenery-phet";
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
import { COMPACT_SPINNER_NUMBER_CONTROL_OPTIONS } from "../MercuryElongationsControlOptions.js";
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
    const yearProperty = new NumberProperty(initial.year, { range: LOCAL_YEAR_RANGE });
    const monthProperty = new NumberProperty(initial.month, { range: CIVIL_MONTH_RANGE });
    const dayProperty = new NumberProperty(initial.day, { range: CIVIL_DAY_RANGE });
    const hourProperty = new NumberProperty(initial.hour, { range: CIVIL_HOUR_RANGE });
    const dayRangeProperty = new Property(new Range(1, daysInMonth(initial.year, initial.month)));

    let syncingFromModel = false;
    let syncingToModel = false;
    const pushToModel = (): void => {
      if (syncingFromModel) {
        return;
      }
      syncingToModel = true;
      model.setCivilTimeAndPause(
        localPartsToCivilTime(
          {
            year: yearProperty.value,
            month: monthProperty.value,
            day: dayProperty.value,
            hour: hourProperty.value,
            minute: localParts().minute,
          },
          model.longitudeProperty.value,
        ),
      );
      syncingToModel = false;
    };
    const updateDayRange = (): void => {
      const maxDay = daysInMonth(yearProperty.value, monthProperty.value);
      dayRangeProperty.value = new Range(1, maxDay);
      if (dayProperty.value > maxDay) {
        dayProperty.value = maxDay;
      }
    };

    yearProperty.lazyLink(() => {
      updateDayRange();
      pushToModel();
    });
    monthProperty.lazyLink(() => {
      updateDayRange();
      pushToModel();
    });
    dayProperty.lazyLink(pushToModel);
    hourProperty.lazyLink(pushToModel);

    // The UTC instant is authoritative; changing longitude re-labels it in the new local time.
    Multilink.multilink([model.civilTimeMsProperty, model.longitudeProperty], (civilTimeMs, longitudeDeg) => {
      if (syncingToModel) {
        return;
      }
      syncingFromModel = true;
      const parts = civilTimeToLocalParts(civilTimeMs, longitudeDeg);
      // Widen the day range first so no intermediate state has the day outside it.
      dayRangeProperty.value = CIVIL_DAY_RANGE;
      yearProperty.value = parts.year;
      monthProperty.value = parts.month;
      dayProperty.value = parts.day;
      hourProperty.value = parts.hour;
      dayRangeProperty.value = new Range(1, daysInMonth(parts.year, parts.month));
      syncingFromModel = false;
    });

    const spinner = (
      titleProperty: TReadOnlyProperty<string>,
      numberProperty: NumberProperty,
      range: Range,
      accessibleName: TReadOnlyProperty<string>,
      enabledRangeProperty?: Property<Range>,
    ): NumberControl =>
      new NumberControl(titleProperty, numberProperty, range, {
        ...COMPACT_SPINNER_NUMBER_CONTROL_OPTIONS,
        delta: 1,
        numberDisplayOptions: { decimalPlaces: 0, maxWidth: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_MAX_WIDTH },
        titleNodeOptions: {
          font: new PhetFont(CONTROL_FONT_SIZE),
          fill: MercuryElongationsColors.textColorProperty,
          maxWidth: LOCAL_DATE_TIME_CONTROL_SETTINGS.SPINNER_MAX_WIDTH,
        },
        accessibleName,
        ...(enabledRangeProperty ? { enabledRangeProperty } : {}),
      });

    super({
      rows: [
        [
          spinner(controls.yearStringProperty, yearProperty, LOCAL_YEAR_RANGE, a11y.yearStringProperty),
          spinner(controls.monthStringProperty, monthProperty, CIVIL_MONTH_RANGE, a11y.monthStringProperty),
        ],
        [
          spinner(controls.dayStringProperty, dayProperty, CIVIL_DAY_RANGE, a11y.dayStringProperty, dayRangeProperty),
          spinner(controls.hourStringProperty, hourProperty, CIVIL_HOUR_RANGE, a11y.hourStringProperty),
        ],
      ],
      xSpacing: LOCAL_DATE_TIME_CONTROL_SETTINGS.CONSTRUCTOR_X_SPACING,
      ySpacing: LOCAL_DATE_TIME_CONTROL_SETTINGS.CONSTRUCTOR_Y_SPACING,
      xAlign: "right",
    });
  }
}
