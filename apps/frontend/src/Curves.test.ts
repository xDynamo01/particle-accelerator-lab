import { expect, it } from "vitest";
import { make, parse, serialize } from "./model";
import { WindingCurve } from "./centerline";
it("matches the coil centerline and blocks invalid imports", () => {
  const part = make("helix", 0);
  const g = part.shape!;
  const curve = new WindingCurve(g, true);
  expect(curve.getPointAt(0).x).toBeCloseTo(1.56);
  expect(curve.getPointAt(0).distanceTo(curve.getPointAt(1))).toBeLessThan(
    1e-12,
  );
  expect(curve.getPointAt(1 / 48).y).toBeCloseTo(0.36);
  g.arc = 180;
  expect(() => parse(serialize([part]))).toThrow();
});
