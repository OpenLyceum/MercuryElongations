import type { Node } from "scenerystack/scenery";
import { NumberSpinner } from "scenerystack/sun";
import { describe, expect, it } from "vitest";
import { civilTimeToLocalParts } from "../../../src/common/astronomy/dateTime.js";
import { MercurySystemModel } from "../../../src/common/model/MercurySystemModel.js";
import { LocalDateTimeControl } from "../../../src/common/view/LocalDateTimeControl.js";
import { StringManager } from "../../../src/i18n/StringManager.js";

type Field = "year" | "month" | "day" | "hour";
const FIELDS: readonly Field[] = ["year", "month", "day", "hour"];

const createControl = (civilTimeMs: number, longitudeDeg?: number) => {
  const model = new MercurySystemModel();
  if (longitudeDeg !== undefined) {
    model.longitudeProperty.value = longitudeDeg;
  }
  model.setCivilTimeMs(civilTimeMs);
  const spinners = new LocalDateTimeControl(model)
    .getSubtreeNodes()
    .filter((node: Node): node is NumberSpinner => node instanceof NumberSpinner);
  const names = StringManager.getInstance().getCommonA11yStrings().controls;
  const nameOf = {
    year: names.yearStringProperty,
    month: names.monthStringProperty,
    day: names.dayStringProperty,
    hour: names.hourStringProperty,
  };
  const spinner = (field: Field): NumberSpinner =>
    spinners.find((node) => node.accessibleName === nameOf[field].value) as NumberSpinner;
  return {
    model,
    /** What an arrow key does: presses the spinner's own increment or decrement button. */
    press: (field: Field, direction: "up" | "down") => {
      const emitter =
        direction === "up" ? spinner(field).pdomIncrementDownEmitter : spinner(field).pdomDecrementDownEmitter;
      emitter.emit(true);
    },
    fields: () => FIELDS.map((field) => Number(spinner(field).inputValue)),
    clock: () => {
      const parts = civilTimeToLocalParts(model.civilTimeMsProperty.value, model.longitudeProperty.value);
      return FIELDS.map((field) => parts[field]);
    },
  };
};

describe("LocalDateTimeControl", () => {
  it("gives each date field a focusable control that changes the clock", () => {
    const control = createControl(Date.UTC(2024, 4, 10, 18));
    for (const [index, field] of FIELDS.entries()) {
      const before = control.clock();
      control.press(field, "up");
      expect(control.clock()[index], field).toBe((before[index] as number) + 1);
      expect(control.fields()).toEqual(control.clock());
      control.press(field, "down");
      expect(control.clock()).toEqual(before);
    }
  });

  it("clips the day when the month gets shorter", () => {
    const control = createControl(Date.UTC(2023, 0, 31, 18));
    control.press("month", "up");
    expect(control.clock().slice(0, 3)).toEqual([2023, 2, 28]);
    expect(control.fields()).toEqual(control.clock());
  });

  it("shows the clock's own date after an edit past the start of the range", () => {
    const control = createControl(Date.UTC(1500, 4, 31, 23, 59));
    control.press("year", "down");
    expect(control.clock()).toEqual([1499, 12, 31, 18]);
    expect(control.fields()).toEqual(control.clock());
    // A second rejected edit leaves the clock where it was, and the fields with it.
    control.press("day", "down");
    expect(control.fields()).toEqual([1499, 12, 31, 18]);
  });

  it("shows the clock's own date after an edit past the end of the range", () => {
    const control = createControl(Date.UTC(2500, 5, 1), 0);
    control.press("year", "up");
    expect(control.clock()).toEqual([2500, 12, 31, 23]);
    expect(control.fields()).toEqual(control.clock());
    control.press("year", "up");
    expect(control.fields()).toEqual([2500, 12, 31, 23]);
  });
});
