import { expect, it } from "vitest";
import { trajectoryPoints } from "./trajectory";
it("passes every position unchanged to the line and marker in SI", () => {
  const samples = Array.from({ length: 301 }, (_, i) => [
    i / 100,
    i,
    -i,
    Math.sin(i),
    4,
    5,
    6,
    7,
  ]);
  expect(trajectoryPoints(samples)).toEqual(samples.map((r) => r.slice(1, 4)));
});
