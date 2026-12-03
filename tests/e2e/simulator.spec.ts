import { expect, test } from "@playwright/test";

test("3D simulyator: brifing, yuklanish va boshqaruv", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/simulator?mode=TRAINING");
  const start = page.getByRole("button", { name: "Boshlash" });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Pauza (Esc)" })).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Pauza" })).toBeVisible();
  expect(errors).toEqual([]);
});
