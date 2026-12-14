import { expect, test } from "@playwright/test";

const PATH: Record<string, ("ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown")[]> = {
  "1": ["ArrowLeft", "ArrowUp"],
  "2": ["ArrowLeft", "ArrowDown"],
  "3": ["ArrowUp"],
  "4": ["ArrowDown"],
  "5": ["ArrowRight", "ArrowUp"],
  R: ["ArrowRight", "ArrowDown"],
};
const BACK: Record<string, ("ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown")[]> = {
  "1": ["ArrowDown", "ArrowRight"],
  "2": ["ArrowUp", "ArrowRight"],
  "3": ["ArrowDown"],
  "4": ["ArrowUp"],
  "5": ["ArrowDown", "ArrowLeft"],
  R: ["ArrowUp", "ArrowLeft"],
};

test("uzatmalar trenajori: dastak sxemasi — mufta bilan 10 ta uzatma xatosiz", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/practical/gearbox");
  const hint = page.getByTestId("gearbox-hint");
  await expect(hint).toContainText("Uzatma:");
  // Mufta bosilmagan holda — uzatma kirmaydi, xato tushuntiriladi
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("gearbox-mistakes")).toContainText("Mufta bosilmagan");
  await page.keyboard.press("ArrowDown");
  await page.getByRole("button", { name: "Qaytadan" }).click();
  await expect(page.getByText("Hozircha xato yo'q.")).toBeVisible();

  await page.keyboard.down("Shift");
  await page.waitForTimeout(400);
  for (let k = 0; k < 10; k++) {
    const title = (await hint.locator("div.text-lg").textContent()) ?? "";
    const g = title.replace("Uzatma:", "").trim().split(" ")[0];
    for (const key of PATH[g]) await page.keyboard.press(key);
    await expect(page.getByTestId("gearbox-gear")).toHaveText(g);
    if (k === 9) break; // oxirgi uzatmadan keyin mashq yakunlanadi
    for (const key of BACK[g]) await page.keyboard.press(key);
    await expect(page.getByTestId("gearbox-gear")).toHaveText("N");
  }
  await page.keyboard.up("Shift");
  await expect(hint).toContainText("Mashq yakunlandi");
  await expect(hint).toContainText("Xatolar: 0");
  expect(errors).toEqual([]);
});

test("uzatmalar trenajori: 1→5 mashqi — qo'zg'alish bo'yicha yordam", async ({ page }) => {
  await page.goto("/practical/gearbox");
  await page.getByRole("tab", { name: "Yuqoriga: 1 → 5" }).click();
  const hint = page.getByTestId("gearbox-hint");
  await expect(hint).toContainText("1-uzatma");
  await expect(hint).toContainText("Muftani to'liq bosing");
  await page.keyboard.down("Shift");
  await expect(hint).toContainText("chapga, so'ng yuqoriga");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("gearbox-gear")).toHaveText("1");
  await expect(hint).toContainText("Qo'zg'alish");
  await page.keyboard.up("Shift");
});
