import { test, expect } from "@playwright/test";
for (const [mode, model] of [
  ["composite", "composite-fv/1"],
  ["pair", "two-species-pic/1"],
  ["relay", "relay-bank/1"],
  ["transient", "rc-diode/1"],
  ["mesh", "phasor-mna/1"],
  ["motor", "motor-flux/1"],
  ["box", "box-heat/1"],
  ["empic", "em-pic/1"],
]) {
  test("new study " + mode, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.getByLabel("Ambiente", { exact: true }).selectOption(mode);
    if (mode === "composite")
      await page.getByLabel("Fonte A · W").fill("0.001");
    await page.getByText("Executar estudo").click();
    await expect(page.getByText(model)).toBeVisible({
      timeout: 40000,
    });
    const link = await page.getByText("Relatório").getAttribute("href");
    expect((await page.request.get(link!)).ok()).toBeTruthy();
    if (mode === "composite") {
      await page.getByLabel("Quadro", { exact: true }).fill("4");
      const legend = await page.locator(".heat small").last().innerText();
      const [lo, hi] = legend.split(" K")[0].split(" a ").map(Number);
      expect(hi).toBeGreaterThan(lo);
      await page.getByText("Continuar deste quadro").click();
      await expect(page.getByLabel("Estado inicial")).not.toHaveValue(
        "uniform",
      );
      await page.getByText("Gerar malha da bancada").click();
      await expect(page.getByLabel("Malha · A")).toHaveValue(/A/);
      await expect(page.getByLabel("Estado inicial")).toHaveValue("uniform");
    }
    if (mode === "mesh") {
      await expect(page.getByText("R2", { exact: true })).toBeVisible();
      await page.getByLabel("Ramos do circuito").fill("R1 0 2 1");
      await page.getByText("Executar estudo").click();
      await expect(page.getByRole("alert")).toContainText("fonte", {
        timeout: 15000,
      });
    }
    if (mode === "box" || mode === "empic") {
      await page.getByLabel("Quadro", { exact: true }).fill("4");
      await expect(page.locator("canvas")).toHaveCount(2, { timeout: 15000 });
      await page.getByLabel("Nível relativo").fill("0.35");
      await page.waitForTimeout(750);
      await page.screenshot({ path: ".release/" + mode + "130.png" });
    }
    expect(errors).toEqual([]);
  });
}

test("table requires provenance and integrates known data", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Ambiente", { exact: true }).selectOption("csda");
  await page.getByLabel("Material", { exact: true }).fill("Teste");
  await page.getByLabel("Partícula", { exact: true }).fill("Hipotética");
  await page.getByLabel("Fonte e versão").fill("Teste matemático, constante");
  await page.getByLabel("Tabela de frenagem").fill("0.1 2\n1 2");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("csda-table/1")).toBeVisible({ timeout: 20000 });
  await expect(
    page.locator(".metrics").getByText("0.25", { exact: true }),
  ).toBeVisible();
});

test("motor with history and a resumed state", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente", { exact: true }).selectOption("motor");
  await page.getByLabel("Indutância de memória").fill("0.02");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("motor-memory/1")).toBeVisible({
    timeout: 25000,
  });
  await page.getByLabel("Amostra de partida").fill("250");
  await page.getByText("Continuar desta amostra").click();
  await expect(page.getByLabel("Estado · rest")).not.toHaveValue("rest");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("motor-memory/1")).toBeVisible({
    timeout: 25000,
  });
});
test("3D EM beams and reconstructed frame", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Ambiente", { exact: true }).selectOption("empic");
  await page.getByLabel("Células por eixo").selectOption("8");
  await page.getByLabel("Dispersão por eixo").fill("0.001");
  await page.getByText("Executar estudo").click();
  await expect(page.getByText("em-beams/1")).toBeVisible({ timeout: 55000 });
  await page.getByText("Continuar deste quadro").click();
  await expect(page.getByLabel("Passos anteriores")).not.toHaveValue("0");
});
