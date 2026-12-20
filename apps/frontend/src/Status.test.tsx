// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { Status } from "./Status";
it("rejects incompatible schemas", async () => {
  vi.stubGlobal("fetch", async () => ({
    json: () => ({ status: "ok", schema_version: 2 }),
  }));
  const ui = render(<Status />);
  expect(await ui.findByText("API incompatível")).toBeTruthy();
  ui.unmount();
  vi.unstubAllGlobals();
});
