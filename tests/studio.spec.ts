import { test, expect } from "@playwright/test";
test("integration", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("API online")).toBeVisible({ timeout: 60000 });
});
test("workspace", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible({ timeout: 60000 });
  await page.getByRole("button", { name: /01 Emissor/ }).click();
  await expect(page.locator("h1")).toHaveText("Emissor");
  await page.getByTitle("Grade").click();
  await page.mouse.move(247, 215);
  await page.mouse.down();
  await page.mouse.move(300, 215, { steps: 4 });
  await page.mouse.up();
  await page.reload();
  await expect(page.getByTitle("Grade")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  expect(
    await page
      .locator("aside")
      .first()
      .evaluate((el) => el.clientWidth),
  ).toBeGreaterThan(280);
  await page.getByTitle("Grade").click();
  await page.mouse.move(650, 320);
  await page.mouse.down();
  await page.mouse.move(685, 335, { steps: 3 });
  await page.mouse.up();
  await page.getByTitle("Restaurar câmera").click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "test-results/view.png" });
  expect(errors).toEqual([]);
});

test("assembly", async ({ page }) => {
  await page.goto("/");
  await page.getByTitle("Nova montagem").click();
  await page.getByTitle("Adicionar Emissor", { exact: true }).click();
  await page.getByTitle("Adicionar Tubo de vácuo").click();
  await page.getByLabel("Conectar após").selectOption({ index: 1 });
  await expect(page.getByLabel("pX", { exact: true })).toHaveValue("1.01");
  await page.getByLabel("aY").fill("0.3");
  await page.getByLabel("aY").press("Enter");
  await page.getByTitle("Desfazer").click();
  await expect(page.getByLabel("aY")).toHaveValue("0");
  await page.getByTitle("Refazer").click();
  const download = page.waitForEvent("download");
  await page.getByTitle("Salvar montagem").click();
  const file = await (await download).path();
  await page.getByTitle("Nova montagem").click();
  await page.locator("input[type=file]").setInputFiles(file!);
  await expect(page.getByRole("button", { name: /02 Tubo/ })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /02 Tubo/ }).click();
  await expect(page.getByLabel("aY")).toHaveValue("0.3");
});

test("scientific workflow", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Material", { exact: true }).selectOption("Cobre");
  await expect(page.getByText(/8960.*NIST/)).toBeVisible();
  await page.getByLabel("Material", { exact: true }).selectOption("custom");
  await page.getByLabel("Densidade").fill("75");
  await page.getByText("Aplicar").click();
  await expect(page.getByText(/75.*hipotético/)).toBeVisible();
  await page.getByRole("tab", { name: /telemetria/ }).click();
  await page.getByRole("button", { name: "Simular" }).click();
  await expect(page.getByText(/Resíduo máx/)).toBeVisible();
  await expect(page.getByTestId("accuracy")).toContainText("erro máximo");
  await page.getByTitle("Parar").click();
  await expect(page.getByLabel("Amostra")).toHaveValue("0");
  await page.screenshot({ path: "test-results/run.png" });
  await page.getByLabel("Δt").fill("2e-8");
  const downloading = page.waitForEvent("download");
  await page.getByTitle("Salvar montagem").click();
  const path = await (await downloading).path();
  await page.getByLabel("Δt").fill("1");
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.getByLabel("Δt")).toHaveValue("2e-8");
  await page.getByLabel("Δt").fill("1");
  await page.getByRole("button", { name: "Simular" }).click();
  await expect(page.getByRole("alert")).toContainText("Reduza");
});
