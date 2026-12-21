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

test("M10 · measured Landau mode and phase space", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente").selectOption("plasma");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("vlasov-poisson-1d1v/1")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText(/-0.15333/)).toBeVisible();
  await expect(page.getByLabel("δf normalizada")).toBeVisible();
  await page.screenshot({ path: "test-results/plasma.png" });
  await page.getByLabel("Quadro").fill("20");
  await page.getByLabel("kλD").selectOption("0.4");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText(/-0.06614/)).toBeVisible();
});

test("M11 · energy accounting, limits and efficiency", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente").selectOption("energy");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("thermal-bus/1")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/Limite térmico atingido/)).toBeVisible();
  await expect(page.getByText(/Potência da rede acima/)).toBeVisible();
  await page.screenshot({ path: "test-results/energy.png" });
  await page.getByLabel("η de saída").fill("1.1");
  await page.getByText("Executar estudo").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("η de saída").fill("1");
  await page.getByLabel("Eficiência útil").fill("1");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText(/Abaixo do limite/)).toBeVisible();
});
