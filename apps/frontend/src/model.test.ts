import { expect, it } from "vitest";
import {
  initial,
  attach,
  linked,
  parse,
  serialize,
  make,
  useScene,
} from "./model";
it("resolves axial ports after rotation", () => {
  const a = make("source", 0),
    b = make("tube", 2);
  a.a[2] = Math.PI / 2;
  const c = attach(a, b, [a, b]);
  expect(c.p[1]).toBeCloseTo(1.01);
  expect(linked(a, c)).toBe(true);
  expect(() => attach(a, make("tube", 1), [a, c])).toThrow();
  expect(() => attach(b, a, [a, b])).toThrow();
  c.p[1] += 1;
  expect(linked(a, c)).toBe(false);
});
it("round trips and rejects corrupt files", () => {
  expect(parse(serialize(initial))).toEqual(initial);
  expect(() => parse(serialize([initial[0], initial[0]]))).toThrow();
  expect(() => parse(serialize([make("coil", Infinity)]))).toThrow();
});
it("undo and redo", () => {
  const s = useScene.getState();
  s.commit([]);
  s.undo();
  expect(useScene.getState().parts).toEqual(initial);
  s.redo();
  expect(useScene.getState().parts).toEqual([]);
});
