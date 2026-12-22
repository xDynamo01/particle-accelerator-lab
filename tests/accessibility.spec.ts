import { test, expect } from "@playwright/test";

test("estudos com nomes acessíveis, foco e teclado", async ({ page }) => {
  await page.goto("/");
  const mode = page.getByLabel("Ambiente", { exact: true });
  for (const key of [
    "ensemble",
    "plasma",
    "energy",
    "concept",
    "ac",
    "em",
    "pic",
    "mesh",
    "motor",
    "box",
    "empic",
    "composite",
    "relay",
    "transient",
    "pair",
    "csda",
    "sweep",
  ]) {
    await mode.selectOption(key);
    const group = page.getByRole("group", { name: "Parâmetros do estudo" });
    await expect(group).toBeVisible();
    const fields = group.locator("input,select,textarea");
    for (const field of await fields.all())
      await expect(field).toHaveAccessibleName(/\S/);
    await fields.first().focus();
    await page.keyboard.press("Tab");
    await expect(fields.nth(1)).toBeFocused();
  }
  const run = page.getByRole("button", { name: "Executar estudo" });
  await run.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Relatório" })).toBeVisible();
});
