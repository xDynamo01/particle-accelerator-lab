import { test, expect } from "@playwright/test";
import { stat } from "node:fs/promises";
test("recover layout, projections, PNG and WebM", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ark.layout", "{"));
  await page.goto("/");
  await page.getByTitle("Alternar projeção").click();
  await expect(page.getByText("Ortográfica")).toBeVisible();
  await page.getByTitle(/^Vetores de/).click();
  await expect(page.getByText(/Direções normalizadas/)).toBeVisible();
  await expect(page.locator(".view canvas")).toBeVisible();
  const png = page.waitForEvent("download");
  await page.getByTitle("Exportar cena PNG").click();
  expect((await stat(await (await png).path())).size).toBeGreaterThan(1000);
  await page.getByTitle(/^Gravar cena/).click();
  await expect(page.getByLabel("Ambiente")).toBeDisabled();
  await page.waitForTimeout(1100);
  const video = page.waitForEvent("download");
  await page.getByTitle("Encerrar e baixar vídeo").click();
  expect((await stat(await (await video).path())).size).toBeGreaterThan(1000);
});
test("RK4 persists and reports accuracy", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /telemetria/ }).click();
  await page.getByLabel("Solver", { exact: true }).selectOption("rk4");
  await page.getByRole("button", { name: "Simular" }).click();
  await expect(page.getByTestId("accuracy")).toBeVisible();
  await expect(page.getByLabel("Velocidade da reprodução")).toBeInViewport();
  await page.getByLabel("Velocidade da reprodução").selectOption("2");
  await page.reload();
  await page.getByRole("tab", { name: /telemetria/ }).click();
  await expect(page.getByLabel("Solver", { exact: true })).toHaveValue("rk4");
});
test("cancel and rerun", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente").selectOption("concept");
  await page.getByText("Executar estudo").click();
  await page.getByText("Cancelar estudo").click();
  await expect(page.getByRole("alert")).toContainText("cancelado");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("Relatório")).toBeVisible({ timeout: 15000 });
});

test("heat axis and comparison", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente").selectOption("sweep");
  await page.getByLabel("Variar").selectOption("Calor · W");
  await page.getByLabel("Fim · W").fill("40000");
  for (const n of ["5", "6"]) {
    await page.getByLabel("Pontos").fill(n);
    await page.getByText("Executar estudo").click();
    await expect(page.locator("tbody tr:visible")).toHaveCount(2 * Number(n), {
      timeout: 15000,
    });
  }
  await page.getByText("Comparar com outro estudo").click();
  await page.getByLabel("Execução B").selectOption({ index: 1 });
  await expect(page.getByText("B − A")).toBeVisible();
  await expect(page.getByText(/6 → 5/)).toBeVisible();
});

test("study input autosave, transfer and damaged JSON", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByLabel("Ambiente", { exact: true });
  await mode.selectOption("concept");
  const heat = page.getByLabel("Calor externo");
  await heat.fill("53200");
  const saved = page.waitForEvent("download");
  await page.getByTitle("Salvar parâmetros JSON").click();
  const path = await (await saved).path();
  await page.reload();
  await mode.selectOption("concept");
  await expect(heat).toHaveValue("53200");
  await heat.fill("40500");
  const file = page.locator("input[type=file]");
  await file.setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await expect(page.getByRole("alert")).toContainText("incompatível");
  await expect(heat).toHaveValue("40500");
  await file.setInputFiles(path);
  await expect(heat).toHaveValue("53200");
});

test("inspection stays separate from geometry", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");
  const x = page.getByLabel("pX", { exact: true });
  const before = await x.inputValue();
  await page.getByTitle("Inspecionar montagem").click();
  await page
    .getByRole("combobox", { name: "Vista", exact: true })
    .selectOption("Lateral");
  await page.getByLabel("Medir até").selectOption({ index: 1 });
  await expect(page.getByText(/Entre origens/)).toBeVisible();
  await page.getByLabel("Plano de corte").selectOption("XY");
  await page.getByLabel("Opacidade").fill(".5");
  await page.getByLabel("Explodir").fill(".4");
  await expect(page.getByText(/Vista explodida/)).toBeVisible();
  await expect(x).toHaveValue(before);
  await page.screenshot({ path: "test-results/inspection.png" });
  await page.getByText("Redefinir vista").click();
  expect(errors).toEqual([]);
});
