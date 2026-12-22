import { test, expect } from "@playwright/test";
test("series AC and HDF5 round trip", async ({ page, browserName }) => {
  await page.goto("/");
  const mode = page.getByLabel("Ambiente", { exact: true });
  await mode.selectOption("ac");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("rlc-heat/1")).toBeVisible({ timeout: 25000 });
  await page.getByLabel("Quadro", { exact: true }).fill("50");
  await expect(page.getByText(/Perfil térmico · 30 s/)).toBeVisible();
  await page.screenshot({ path: ".release/rlc-" + browserName + ".png" });
  const file = page.waitForEvent("download");
  await page.getByText("HDF5", { exact: true }).click();
  const path = await (await file).path();
  await mode.selectOption("projects");
  await page.getByText("Criar projeto").click();
  await page.getByLabel("Importar série HDF5").setInputFiles(path!);
  await page.getByText("Visualizar série").click();
  await expect(page.getByText("Corrente importada · A")).toBeVisible();
  await page.getByText("Reproduzir no histórico").click();
  await expect(page.getByText(/Amostras e camadas coincidem/)).toBeVisible({
    timeout: 20000,
  });
  await page.getByText("Abrir experimento").click();
  await expect(mode).toHaveValue("ac");
});
test("electromagnetic mode", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente", { exact: true }).selectOption("em");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("maxwell-fluid/1")).toBeVisible({
    timeout: 25000,
  });
  await expect(page.getByText("Campo Bz · T", { exact: true })).toBeVisible();
});

test("copy explicit RLC components from assembly", async ({ page }) => {
  await page.goto("/");
  await page.getByTitle("Nova montagem").click();
  for (const name of ["Fonte CA", "Indutor", "Capacitor", "Resistor"]) {
    await page.getByTitle("Adicionar " + name, { exact: true }).click();
    if (name === "Fonte CA") {
      await page.getByLabel("Frequência · Hz", { exact: true }).fill("78");
      await page.getByLabel("Frequência · Hz", { exact: true }).blur();
    }
  }
  await page.getByLabel("Ambiente", { exact: true }).selectOption("ac");
  await page.getByText("Usar ramo em série da bancada").click();
  await expect(page.getByLabel("Frequência · Hz", { exact: true })).toHaveValue(
    "78",
  );
});
