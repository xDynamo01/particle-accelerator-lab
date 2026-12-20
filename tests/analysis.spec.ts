import { test, expect } from "@playwright/test";
test("M7 · persistence, comparison, refinement, exports", async ({ page }) => {
  await page.goto("/");
  for (const i of [0, 1]) {
    await page.getByRole("tab", { name: "Experimentos" }).click();
    await page
      .getByLabel("Experimento", { exact: true })
      .selectOption(String(i));
    await page.getByText("Carregar modelo").click();
    await page.getByText("Simular", { exact: true }).click();
    await expect(page.getByText(/Resíduo máx/)).toBeVisible({ timeout: 15000 });
  }
  await page.reload();
  await page.getByRole("tab", { name: "Análise" }).click();
  await expect(
    page.getByText("A · Órbita circular", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await page.getByLabel("Comparar B").selectOption({ index: 1 });
  await expect(
    page.getByText("B · Aceleração linear", { exact: true }),
  ).toBeVisible();
  await page.getByText("Testar convergência de A").click();
  await expect(page.getByTestId("convergence")).toContainText("Ordem 2.000", {
    timeout: 20000,
  });
  await expect(page.locator(".recharts-line-curve")).toHaveCount(2);
  await page.screenshot({ path: "test-results/analysis.png" });
  for (const name of ["CSV", "HDF5", "Relatório"]) {
    const file = page.waitForEvent("download");
    await page.getByRole("link", { name }).click();
    expect(await (await file).failure()).toBeNull();
  }
  await page.getByText("Restaurar A").click();
  await expect(page.getByLabel("velocity0")).toHaveValue("650000");
});
