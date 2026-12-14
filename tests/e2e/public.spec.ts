import { expect, test } from "@playwright/test";

const PAGES = ["/", "/dashboard", "/theory/exam", "/theory/topics", "/theory/tickets", "/theory/marathon", "/theory/mistakes", "/theory/saved", "/signs", "/rules", "/practical", "/practical/exercises", "/practical/exam", "/practical/gearbox", "/full-exam", "/stats", "/history", "/profile", "/login", "/register"];

test.describe("ochiq sahifalar", () => {
  for (const path of PAGES) {
    test(`${path} ochiladi va xatosiz`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("bosh sahifada mustaqil simulyator ekani aytilgan", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("mustaqil o'quv simulyatori", { exact: false }).first()).toBeVisible();
  });

  test("yo'l belgilarini qidirish va batafsil oyna", async ({ page }) => {
    await page.goto("/signs");
    await page.getByPlaceholder("Raqam yoki nom bo'yicha qidirish").fill("2.4");
    const card = page.getByRole("button", { name: /2\.4/ }).first();
    await card.click();
    await expect(page.getByRole("dialog")).toContainText("2.4");
  });

  test("admin sahifasi mehmonni kirish sahifasiga yo'naltiradi", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin|\/login\?next=\/admin/);
  });

  test("admin API ruxsatsiz so'rovni rad etadi", async ({ request }) => {
    const r = await request.post("/api/admin/questions/bulk", { data: { ids: ["000000000000000000000000"], status: "APPROVED" } });
    expect([401, 403]).toContain(r.status());
  });

  test("mobil menyu @mobile", async ({ page }) => {
    await page.goto("/");
    const btn = page.getByRole("button", { name: "Menyuni ochish" });
    if (await btn.isVisible()) {
      await btn.click();
      await expect(page.getByRole("link", { name: "Yo'l belgilari" }).last()).toBeVisible();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
