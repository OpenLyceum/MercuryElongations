/**
 * Checks of the real controls through Scenery's parallel DOM: what a keyboard or
 * screen-reader user can reach, and what is announced.
 *
 * Run: npx playwright test tests/browser
 */

import { expect, type Page, test } from "@playwright/test";

test.use({ viewport: { width: 1024, height: 700 } });

const open = async (page: Page, screen: 1 | 2, query = ""): Promise<void> => {
  await page.goto(`/?ea&screens=${screen}&date=2024-05-25T12:00:00Z&lon=0${query}`);
  await expect(page.getByLabel("Set local year")).toBeAttached({ timeout: 60_000 });
};

/** Text of the screen-reader live regions, collected as it changes. */
const recordAnnouncements = async (page: Page): Promise<() => Promise<string>> => {
  await page.evaluate(() => {
    const spoken: string[] = [];
    (globalThis as unknown as { spoken: string[] }).spoken = spoken;
    for (const region of document.querySelectorAll("[aria-live]")) {
      new MutationObserver(() => spoken.push(region.textContent ?? "")).observe(region, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
  });
  return () => page.evaluate(() => (globalThis as unknown as { spoken: string[] }).spoken.join("\n"));
};

for (const screen of [1, 2] as const) {
  test(`screen ${screen}: every date field is in the tab order and takes arrow keys`, async ({ page }) => {
    await open(page, screen);
    for (const [name, value, next] of [
      ["Set local year", "2024", "2025"],
      ["Set local month", "5", "6"],
      ["Set local day", "25", "26"],
      ["Set local hour", "12", "13"],
    ] as const) {
      const field = page.getByLabel(name);
      await expect(field).toHaveValue(value);
      expect(await field.evaluate((element) => (element as HTMLElement).tabIndex)).toBe(0);
      await field.focus();
      await page.keyboard.press("ArrowUp");
      await expect(field).toHaveValue(next);
    }
  });

  test(`screen ${screen}: jumps and day steps are announced`, async ({ page }) => {
    await open(page, screen);
    const spoken = await recordAnnouncements(page);
    await page.getByRole("button", { name: "Move forward one solar day" }).press("Enter");
    await expect.poll(spoken).toContain("2024-05-26 12:00 local solar time. Mercury is");
    await page.getByRole("button", { name: "Go to the next greatest elongation" }).press("Enter");
    await expect.poll(spoken).toMatch(/2024-07-2\d .* degrees east of the Sun/);
  });
}

test("plus, with or without Shift, zooms the sky in", async ({ page }) => {
  await open(page, 1);
  const sky = page.getByLabel("Sky view", { exact: true });
  const summary = page.locator("body");
  await sky.focus();
  await expect(summary).toContainText("field of view 72.0°");
  await page.keyboard.press("Shift+Equal");
  await expect(summary).toContainText("field of view 57.6°");
  await page.keyboard.press("Equal");
  await expect(summary).toContainText("field of view 46.1°");
  await page.keyboard.press("Minus");
  await expect(summary).toContainText("field of view 57.6°");
});

test("the greatest-elongation button is disabled at the end of the date range", async ({ page }) => {
  await page.goto("/?ea&screens=2&date=2500-12-26T00:00:00Z");
  const next = page.getByRole("button", { name: "Go to the next greatest elongation" });
  await expect(next).toBeAttached({ timeout: 60_000 });
  await expect(next).toHaveAttribute("aria-disabled", "true");
});
