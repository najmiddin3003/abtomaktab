import { expect, test } from "@playwright/test";

const email = process.env.ADMIN_EMAIL ?? "admin@avtoexam.local";
const password = process.env.ADMIN_PASSWORD ?? "ChangeMe!2026";

test("administrator kiradi va barcha bo'limlar ochiladi", async ({ page }) => {
  await page.goto("/login?next=/admin");
  await page.getByLabel(/pochta/i).fill(email);
  await page.getByLabel(/parol/i).fill(password);
  await page.getByRole("button", { name: /Kirish/ }).last().click();
  await page.waitForURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Umumiy holat" })).toBeVisible();
  for (const [path, heading] of [
    ["/admin/questions", "Savollar"],
    ["/admin/import", "Import va eksport"],
    ["/admin/media", "Rasmlar"],
    ["/admin/catalog", "Mavzular va manbalar"],
    ["/admin/settings", "Imtihon sozlamalari"],
    ["/admin/tracks", "Avtodromlar"],
    ["/admin/users", "Foydalanuvchilar"],
    ["/admin/reports", "Foydalanuvchi xabarlari"],
    ["/admin/audit", "Audit jurnali"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  // Import: tekshirish rejimi bazani o'zgartirmaydi
  const r = await page.request.post("/api/admin/questions/import", {
    data: { format: "csv", content: "code,category,text,option1,option2,correct,explanation\nE2E-1,svetoforlar,E2E savol matni,A,B,1,Izoh", dryRun: true },
    headers: { origin: new URL(page.url()).origin },
  });
  expect((await r.json()).summary.create).toBe(1);
});
