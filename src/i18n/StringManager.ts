/**
 * StringManager.ts
 *
 * Centralizes all localized string access for the simulation.
 *
 * Strings are loaded from JSON files per locale and wrapped in reactive
 * Property objects by SceneryStack. When the user switches language in the
 * Preferences dialog, all StringProperties update automatically.
 *
 * ── How to add a locale ───────────────────────────────────────────────────────
 * 1. Create src/i18n/strings_XX.json with the same keys as strings_en.json
 * 2. Import it below and add `XX: stringsXX` to the locale map
 * 3. Add "XX" to `availableLocales` in src/init.ts
 *
 * ── How to add a string ───────────────────────────────────────────────────────
 * 1. Add the key + English value to strings_en.json
 * 2. Add the same key + translated value to ALL other locale files
 *    (TypeScript will show an error here if any locale is missing a key)
 * 3. Expose the new StringProperty via a new getter method below
 *
 * ── JSON and getter layout (fleet standard, see Baton CONVENTIONS.md §4) ──────
 * Top-level keys, in order: "title", "screens", domain groups, "a11y", "preferences".
 * Accessibility text is nested per screen: "a11y.<screenKey>" matches "screens.<screenKey>";
 * text shared by several screens goes in "a11y.common".
 * Getters: getTitleStringProperty, getScreenNames, getA11yStrings (whole a11y tree),
 * get<Screen>A11yStrings (one screen), getPreferences, and get<Group>Strings for every
 * other top-level group. Fill {{placeholders}} with PatternStringProperty or
 * StringUtils.fillIn, never String.replace.
 */

import type { ReadOnlyProperty } from "scenerystack/axon";
import { LocalizedString } from "scenerystack/chipper";
import stringsEn from "./strings_en.json";
import stringsEs from "./strings_es.json";
import stringsFr from "./strings_fr.json";

// biome-ignore lint/complexity/noVoid: compile-time locale parity
void (stringsFr satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: compile-time locale parity
void (stringsEn satisfies typeof stringsFr);
// biome-ignore lint/complexity/noVoid: compile-time locale parity
void (stringsEs satisfies typeof stringsEn);
// biome-ignore lint/complexity/noVoid: compile-time locale parity
void (stringsEn satisfies typeof stringsEs);

const stringProperties = LocalizedString.getNestedStringProperties({ en: stringsEn, es: stringsEs, fr: stringsFr });

export class StringManager {
  private static instance: StringManager | null = null;

  private constructor() {}

  public static getInstance(): StringManager {
    StringManager.instance ??= new StringManager();
    return StringManager.instance;
  }

  public getTitleStringProperty(): ReadOnlyProperty<string> {
    return stringProperties.titleStringProperty;
  }

  public getScreenNames() {
    return stringProperties.screens;
  }

  public getLabelStrings() {
    return stringProperties.labels;
  }

  public getLocationStrings() {
    return stringProperties.locations;
  }

  public getEventStrings() {
    return stringProperties.events;
  }

  public getControlStrings() {
    return stringProperties.controls;
  }

  public getPatternStrings() {
    return stringProperties.patterns;
  }

  public getCommonA11yStrings() {
    return stringProperties.a11y.common;
  }

  public getPlanetariumA11yStrings() {
    return stringProperties.a11y.planetarium;
  }

  public getOrbitsA11yStrings() {
    return stringProperties.a11y.orbits;
  }
  /** Accessibility strings for every screen, one group per screen key. */
  public getA11yStrings() {
    return stringProperties.a11y;
  }

  public getPreferences() {
    return stringProperties.preferences;
  }
}
