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
  await page.screenshot({ path: ".release/desktop120.png" });
  const mode = page.getByLabel("Ambiente", { exact: true });
  for (const name of [
    "ensemble",
    "plasma",
    "energy",
    "concept",
    "sweep",
    "ac",
    "em",
    "pic",
  ]) {
    await mode.selectOption(name);
    await page.getByText("Executar estudo").click();
    await expect(page.getByText("Relatório")).toBeVisible({ timeout: 16000 });
    const href = await page.getByText("Relatório").getAttribute("href");
    expect((await page.request.get(url + href)).ok()).toBeTruthy();
    if (name === "concept")
      await page.screenshot({ path: ".release/concept.png" });
    if (name === "pic") await expect(page.locator("canvas")).toHaveCount(2);
    console.log(name, "OK");
  }
  expect(
    (
      await page.request.get(url + "/api/v1/health", {
        headers: { Origin: "https://example.org" },
      })
    ).status(),
  ).toBe(403);
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}
