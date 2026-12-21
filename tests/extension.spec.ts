import { test, expect } from "@playwright/test";
test("thermal bridge and parent", async ({ page }) => {
  await page.goto("/");
  await page.getByTitle("Nova montagem").click();
  await page.getByTitle("Adicionar Resistor").click();
  await page.getByLabel("Material", { exact: true }).selectOption("Alumínio");
  await expect(page.getByText(/Cp = 89/)).toBeVisible();
  await page.getByTitle("Adicionar Dissipador").click();
  await page.getByLabel("Grupo pai").selectOption({ index: 1 });
  await page.getByLabel("Contato com").selectOption({ index: 1 });
  await page.getByRole("tab", { name: "Rede", exact: true }).click();
  await page.getByText("Calcular rede").click();
  await expect(page.getByText(/Potência CC 10/)).toBeVisible({
    timeout: 15000,
  });
  await page.getByLabel("Tempo da rede").fill("0");
  await expect(page.getByText(/Resistor · 300/)).toBeVisible();
  await page.getByLabel("Ambiente", { exact: true }).selectOption("projects");
  await page.getByText("Criar projeto").click();
  await page.getByText("Incluir última rede calculada").click();
  await page.getByText("Recalcular rede").click();
  await expect(page.getByLabel("Coluna importada")).toBeVisible({
    timeout: 15000,
  });
});
test("project and benchmarks", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByLabel("Ambiente", { exact: true });
  await mode.selectOption("projects");
  await page.getByText("Criar projeto").click();
  await page.getByText("Incluir bancada").click();
  await page.getByText("Criar cópia").click();
  await expect(page.getByText("Abrir experimento")).toHaveCount(2);
  await page.getByText("Abrir experimento").first().click();
  await expect(mode).toHaveValue("studio");
  await mode.selectOption("validation");
  await expect(page.getByText("Passou", { exact: true })).toHaveCount(36);
  await mode.selectOption("console");
  await expect(page.getByText(/WebGL 2/)).toBeVisible();
});

test("periodic PIC", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.goto("/");
  await page.getByLabel("Ambiente").selectOption("pic");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText(/Equipotencial/)).toBeVisible({ timeout: 30000 });
  await page.getByLabel("Nível relativo").fill(".3");

  await expect(page.locator("canvas")).toHaveCount(2, { timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.getByText(/Equipotencial/).scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".release/pic.png" });
  await page.getByLabel("Ambiente").selectOption("grid");
  await page.getByLabel("Estudo base").selectOption("pic");
  await page.getByText("Usar última execução").click();
  await page.getByLabel("Pontos", { exact: true }).fill("2");
  await page.getByText("Executar grade").click();
  await expect(page.getByText(/Parte 1 de 1/)).toBeVisible({ timeout: 40000 });
  expect(errors).toEqual([]);
});
