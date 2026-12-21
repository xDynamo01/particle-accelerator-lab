import { test, expect } from "@playwright/test";
test("M9 · mixture, density, replay, archive", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente").selectOption("ensemble");
  await expect(page.getByLabel("Espécie B")).toHaveValue("p+ / H+");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("independent-boris/1")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.screenshot({ path: "test-results/ensemble.png", fullPage: true });
  await page.getByLabel("Quadro").fill("0");
  await expect(page.getByText("2048", { exact: true })).toBeVisible();
  await page.getByLabel("Semente").fill("16");
  await expect(page.getByText(/Parâmetros alterados/)).toBeVisible();
  await page.reload();
  await page.getByLabel("Ambiente").selectOption("ensemble");
  await page.getByLabel("Histórico").selectOption({ index: 1 });
  await expect(page.getByText("independent-boris/1")).toBeVisible();
  await expect(page.getByLabel("Semente")).toHaveValue("42");
});
