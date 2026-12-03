import { expect, test } from "@playwright/test";

test("o'quv sinovi: klaviatura bilan javob, sahifa yangilanganda davom etadi, natija va PDF", async ({ page }) => {
  await page.goto("/theory/exam");
  const start = page.getByRole("button", { name: /Imtihonni boshlash|O'quv sinovini boshlash/ });
  await start.click();
  await page.waitForURL(/\/exam\/[a-f0-9]{24}/);
  const examUrl = page.url();
  await expect(page.getByText("Savol 1 / 20")).toBeVisible();

  // 1-savolga klaviatura bilan javob
  await page.keyboard.press("1");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "1-savol, javob berilgan", exact: true })).toBeVisible();

  // Yangilash: javob saqlangan
  await page.reload();
  await expect(page).toHaveURL(examUrl);
  await expect(page.getByRole("button", { name: "1-savol, javob berilgan", exact: true })).toBeVisible();

  // Yakunlash
  await page.getByRole("button", { name: /Yakunlash/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Yakunlash" }).click();
  await page.waitForURL(/\/results\/theory\/[a-f0-9]{24}/);
  await expect(page.getByText("O'tmadi")).toBeVisible();

  const pdfHref = await page.getByRole("link", { name: "PDF" }).getAttribute("href");
  const pdf = await page.request.get(pdfHref!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");

  // Tarix va kabinetda natija ko'rinadi
  await page.goto("/history");
  await expect(page.getByText(/to'g'ri/).first()).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("Nazariy imtihonlar")).toBeVisible();
});

test("tugallangan imtihonga qayta javob yuborib bo'lmaydi", async ({ page }) => {
  await page.goto("/theory/exam");
  await page.getByRole("button", { name: /Imtihonni boshlash|O'quv sinovini boshlash/ }).click();
  await page.waitForURL(/\/exam\/([a-f0-9]{24})/);
  const id = page.url().split("/").pop()!;
  const r1 = await page.request.post(`/api/exams/theory/${id}/finish`, { headers: { origin: new URL(page.url()).origin } });
  expect(r1.status()).toBe(200);
  const r2 = await page.request.post(`/api/exams/theory/${id}/answer`, { data: { position: 1, optionId: "000000000000000000000000" }, headers: { origin: new URL(page.url()).origin } });
  expect(r2.status()).toBeGreaterThanOrEqual(400);
});
