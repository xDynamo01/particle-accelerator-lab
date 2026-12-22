import { chromium, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const url = new URL(process.argv[2]);
  if (url.hostname !== "127.0.0.1") throw Error("Use o serviço local");
  await page.addInitScript({
    path: ".release/a11y/node_modules/axe-core/axe.min.js",
  });
  await page.goto(url.href);
  await expect(page.getByText("API online")).toBeVisible({ timeout: 20000 });
  const menu = page.getByLabel("Ambiente", { exact: true });
  const result = {};
  for (const mode of await menu
    .locator("option")
    .evaluateAll((items) => items.map((i) => i.value))) {
    await menu.selectOption(mode);
    await page.waitForTimeout(500);
    if (mode === "console")
      await expect(page.locator("tbody tr").first()).toBeVisible();
    const audit = await page.evaluate(async () => {
      const report = await window.axe.run({
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      const rechecks = [];
      for (const item of report.incomplete.filter(
        (x) => x.id === "color-contrast",
      )) {
        for (const node of item.nodes) {
          const el = document.querySelector(node.target[0]);
          if (!el) continue;
          el.scrollIntoView({ block: "center" });
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const check = await window.axe.run(el, {
            runOnly: { type: "rule", values: ["color-contrast"] },
          });
          rechecks.push({
            target: node.target,
            passes: check.passes.length,
            review: check.incomplete.length,
          });
          report.violations.push(...check.violations);
        }
      }
      return {
        rechecks,
        version: report.testEngine.version,
        passes: report.passes.length,
        review: report.incomplete.map((x) => ({
          id: x.id,
          nodes: x.nodes.map((n) => [n.target, n.failureSummary]),
        })),
        violations: report.violations.map((x) => ({
          id: x.id,
          nodes: x.nodes.map((n) => [n.target, n.failureSummary]),
        })),
      };
    });
    result[mode] = audit;
    if (mode === "relay") {
      await page.getByText("Executar estudo").click();
      await expect(page.getByText("relay-bank/1")).toBeVisible({
        timeout: 25000,
      });
    }
    if (audit.violations.length)
      console.log(
        mode,
        audit.violations.map((v) => v.id),
      );
  }
  await writeFile(
    ".release/accessibility.json",
    JSON.stringify(result, null, 2),
  );
  console.log(Object.keys(result).length, "ambientes");
  if (Object.values(result).some((x) => x.violations.length))
    process.exitCode = 1;
} finally {
  await browser.close();
}
