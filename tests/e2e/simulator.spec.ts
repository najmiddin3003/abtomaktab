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

test("3D simulyator: avtomobil GLB modeli yuklanadi", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/simulator?mode=TRAINING");
  const start = page.getByRole("button", { name: "Boshlash" });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  // CC BY: model nomi, muallifi va litsenziyasi brifingda ko'rsatilgan
  await expect(page.getByRole("link", { name: /Generic Sedan Car/ })).toHaveAttribute("href", /sketchfab\.com\/3d-models\/generic-sedan-car-/);
  await expect(page.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", /creativecommons\.org\/licenses\/by\/4\.0/);
  await start.click();
  await expect(page.locator('canvas[data-car-model="glb"]')).toBeAttached({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Pauza (Esc)" })).toBeVisible({ timeout: 60_000 });
  // Avtomobil sog'lig'i paneli: boshida 100%
  await expect(page.getByTestId("car-health")).toContainText("Mashina holati");
  await expect(page.getByTestId("car-health")).toContainText("100%");
  expect(errors).toEqual([]);
});

test("3D simulyator: GLB yuklanmasa protsedural modelga qaytadi", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/models/sedan.glb", (r) => r.abort());
  await page.goto("/simulator?mode=TRAINING");
  const start = page.getByRole("button", { name: "Boshlash" });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();
  await expect(page.locator('canvas[data-car-model="procedural"]')).toBeAttached({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: "Pauza (Esc)" })).toBeVisible({ timeout: 60_000 });
  // Bir necha kadr davomida GLB'ga qayta urinish yoki xato bo'lmasligi kerak
  await page.waitForTimeout(1500);
  await expect(page.locator('canvas[data-car-model="procedural"]')).toBeAttached();
  expect(errors).toEqual([]);
});

test("/practical: 3D model mualliflik ma'lumoti (CC BY)", async ({ page }) => {
  await page.goto("/practical");
  const card = page.locator("#model-credits");
  await expect(card.getByRole("heading", { name: "Avtomobil 3D modeli" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Generic Sedan Car" })).toHaveAttribute("href", /sketchfab\.com\/3d-models\/generic-sedan-car-/);
  await expect(card.getByRole("link", { name: /MMC Works/ })).toHaveAttribute("href", "https://sketchfab.com/mmcworks");
  await expect(card.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", /creativecommons\.org\/licenses\/by\/4\.0/);
});

test("3D simulyator: avtopilot (M) — bot boshqaradi, rul va pedallar ko'rinadi", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/simulator?mode=TRAINING");
  const start = page.getByRole("button", { name: "Boshlash" });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();
  await expect(page.getByRole("button", { name: "Pauza (Esc)" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Avtopilot (M)" }).click();
  const panel = page.getByTestId("autopilot-panel");
  // HUD ~10 Hz da yangilanadi; dasturiy rendererda kadrlar sekin — kutish vaqti kattaroq
  await expect(panel).toBeVisible({ timeout: 20_000 });
  await expect(panel).toContainText("Avtopilot boshqarmoqda");
  await expect(panel).toContainText("Tormoz");
  await expect(panel).toContainText("Gaz");
  // Bot ishga tushirish ketma-ketligini bajaradi (kamar, dvigatel...)
  await expect(page.getByTestId("autopilot-task")).not.toHaveText("", { timeout: 10_000 });
  // M — o'chirish: boshqaruv haydovchiga qaytadi
  await page.keyboard.press("m");
  await expect(panel).toBeHidden({ timeout: 20_000 });
  expect(errors).toEqual([]);
});
