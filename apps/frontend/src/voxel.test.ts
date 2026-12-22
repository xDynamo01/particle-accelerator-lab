import { expect, it } from "vitest";
import { make, initial } from "./model";
import { voxelize } from "./voxel";

it("keeps the same mask after translation and ignores hidden parts", () => {
  const moved = initial.map((p) => ({
    ...p,
    p: [p.p[0] + 2, 1, 3] as [number, number, number],
  }));
  const original = voxelize(initial);
  const after = voxelize([...moved, { ...make("coil", -45), hidden: true }]);
  expect(after.mask).toBe(original.mask);
  expect(after.pitch).toBeCloseTo(original.pitch);
  expect(after.mask.replaceAll("\n", "")).toHaveLength(512);
  expect(after.mask).toMatch(/A/);
  expect(after.mask).toMatch(/B/);
});

it("rotates the cylindrical mask by 90 degrees", () => {
  const p = make("tube", 0);
  const before = voxelize([p]).mask.split("\n");
  p.a[2] = Math.PI / 2;
  const after = voxelize([p]).mask.split("\n");
  expect(after).not.toEqual(before);
  for (let z = 0; z < 8; z++)
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        expect(after[8 * z + y][x]).toBe(before[8 * z + 7 - x][y]);
});

it("prioritizes A and reports unresolved pieces", () => {
  const coil = make("coil", 0),
    tube = make("tube", 0);
  const mixed = voxelize([tube, coil, make("helix", 2)]);
  expect(mixed.mask).not.toMatch(/B/);
  expect(mixed.skipped).toBe(2);
  expect(() => voxelize([make("helix", 0)])).toThrow();
});

it("rasterizes curved chambers with a void in the center", () => {
  const shape = voxelize([make("torus", 0)], 16).mask.replaceAll("\n", "");
  expect(shape.length).toBe(4096);
  expect(shape).toContain("C");
  expect(shape[8 * 256 + 8 * 16 + 8]).toBe(".");
});
