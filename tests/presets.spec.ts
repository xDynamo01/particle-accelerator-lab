import { test, expect } from "@playwright/test";
import presets from "../apps/frontend/src/presets.json" with { type: "json" };
test("M6 · five editable experiments", async ({ page }) => {
  await page.goto("/");
  for (const [i, p] of presets.entries()) {
    await page.getByRole("tab", { name: "Experimentos" }).click();
    await page
      .getByLabel("Experimento", { exact: true })
      .selectOption(String(i));
    await expect(page.getByText(p.about, { exact: false })).toBeVisible();
    await page.getByText("Carregar modelo").click();
    await expect(page.getByLabel("Passos", { exact: true })).toHaveValue(
      String(p.config.steps),
    );
    await page.getByText("Simular", { exact: true }).click();
    await expect(page.getByText(/Resíduo máx/)).toBeVisible({ timeout: 15000 });
  }
});
