import { test, expect } from "@playwright/test";
test("M12 · balanço, relatório e bancada", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByLabel("Ambiente");
  await mode.selectOption("concept");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText(/1640 a 3560/)).toBeVisible();
  await expect(page.getByText("Relatório")).toBeVisible();
  await page.getByText(/Substituir montagem pelas/).click();
  await expect(mode).toHaveValue("studio");
  await expect(page.locator("canvas").first()).toBeVisible();
});
