import { chromium, expect } from "@playwright/test";
const url = process.argv[2];
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(url + "/")
      ? route.continue()
      : route.abort(),
  );
  await page.goto(url);
  await expect(page.getByText("API online")).toBeVisible();
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.getByRole("tab", { name: /telemetria/ }).click();
  await page.getByLabel("Solver", { exact: true }).selectOption("rk4");
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/v1/runs/")),
    page.getByRole("button", { name: "Simular" }).click(),
  ]);
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).samples.length).toBeGreaterThan(2);
  await page.getByTitle("Inspecionar montagem").click();
  await page
    .getByRole("combobox", { name: "Vista", exact: true })
    .selectOption("Frontal");
  await page.getByLabel("Plano de corte").selectOption("XY");
  await page.getByLabel("Opacidade").fill(".75");
  await page.getByLabel("Explodir").fill(".2");
  await page.getByLabel("Medir até").selectOption({ index: 1 });
  await expect(page.getByText(/Entre origens/)).toBeVisible();
  await expect(page.getByText(/Vista explodida/)).toBeVisible();
  await page.getByText("Redefinir vista").click();
  await page.getByTitle("Inspecionar montagem").click();
  await page.getByTitle("Restaurar câmera").click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: ".release/desktop150.png" });
  const mode = page.getByLabel("Ambiente", { exact: true });
  for (const name of [
    "ensemble",
    "plasma",
    "energy",
    "concept",
    "sweep",
    "ac",
    "em",
    "mesh",
    "motor",
    "box",
    "empic",
    "composite",
    "relay",
    "transient",
    "pair",
    "csda",
    "pic",
  ]) {
    await mode.selectOption(name);
    if (name === "csda") {
      await page
        .getByLabel("Material", { exact: true })
        .fill("Teste matemático");
      await page.getByLabel("Partícula", { exact: true }).fill("Hipotética");
      await page
        .getByLabel("Fonte e versão")
        .fill("Teste de integração de constante");
      await page.getByLabel("Tabela de frenagem").fill("0.1 2\n1 2");
    }
    await page.getByText("Executar estudo").click();
    await expect(page.getByText("Relatório")).toBeVisible({
      timeout: name === "empic" ? 40000 : 16000,
    });
    const href = await page.getByText("Relatório").getAttribute("href");
    expect((await page.request.get(url + href)).ok()).toBeTruthy();
    if (name === "concept")
      await page.screenshot({ path: ".release/concept.png" });
    if (name === "pic") await expect(page.locator("canvas")).toHaveCount(2);
    if (["composite", "relay"].includes(name)) {
      await page.screenshot({ path: `.release/${name}151.png` });
    }
    console.log(name, "OK");
  }
  expect(
    (
      await page.request.get(url + "/api/v1/health", {
        headers: { Origin: "https://example.org" },
      })
    ).status(),
  ).toBe(403);
  await mode.selectOption("grid");
  const plan = {
    mode: "mesh",
    axis: "frequency",
    start: 30,
    stop: 50,
    points: 2,
    budget: 2,
    parts: 1,
    part: 1,
    base: {},
  };
  const job = await page.request.post(url + "/api/v1/jobs/grid", {
    data: plan,
  });
  expect(job.ok()).toBeTruthy();
  const key = (await job.json()).id;
  const status = async () =>
    await (await page.request.get(url + "/api/v1/jobs/" + key)).json();
  await expect
    .poll(async () => (await status()).state, { timeout: 25000 })
    .toBe("done");
  const fragment = await (
    await page.request.get(url + "/api/v1/studies/" + (await status()).result)
  ).json();
  await page.getByLabel(/Unir resultados/).setInputFiles({
    name: "global.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ inputs: fragment.inputs, samples: fragment.samples }),
    ),
  });
  await page.getByText("Conferir por recálculo local").click();
  await expect(
    page.getByText("Todos os pontos coincidem com o cálculo local."),
  ).toBeVisible({ timeout: 25000 });
  console.log("grid OK");
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}
