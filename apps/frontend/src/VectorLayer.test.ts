import { it, expect } from "vitest";
import { glyph } from "./VectorLayer";
it("renders a field sample at its actual position and direction", () => {
  const g = glyph([1, -2, 3, 3e-6, 0, -4e-6], 20e-6)!;
  expect(g.origin.toArray()).toEqual([1, -2, 3]);
  expect(g.direction.x).toBeCloseTo(0.6);
  expect(g.direction.z).toBeCloseTo(-0.8);
  expect(g.length).toBeCloseTo(0.155 / 2);
  expect(glyph([0, 0, 0, 0, 0, 0], 0)).toBeNull();
});
