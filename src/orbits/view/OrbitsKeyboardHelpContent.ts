/**
 * OrbitsKeyboardHelpContent.ts
 *
 * Content for the keyboard-help dialog (the "?" button in the navigation bar).
 * The rate and step buttons are ordinary buttons. Left column: play/pause and
 * the date and time spinners. Right column: the basic actions, including the
 * Elongation-angle checkbox.
 */

import {
  BasicActionsKeyboardHelpSection,
  SpinnerControlsKeyboardHelpSection,
  TimeControlsKeyboardHelpSection,
  TwoColumnKeyboardHelpContent,
} from "scenerystack/scenery-phet";

export class OrbitsKeyboardHelpContent extends TwoColumnKeyboardHelpContent {
  public constructor() {
    super(
      [
        new TimeControlsKeyboardHelpSection(),
        new SpinnerControlsKeyboardHelpSection({ includeSmallerStepsRow: false }),
      ],
      [new BasicActionsKeyboardHelpSection({ withCheckboxContent: true })],
    );
  }
}
