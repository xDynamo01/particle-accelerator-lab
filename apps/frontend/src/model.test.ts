import { expect, it } from "vitest";
import {
  moveAlong,
  ambiguous,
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

it("distinguishes world axes from local offsets and rejects double connections", () => {
  const part = make("tube", 0);
  part.a[2] = Math.PI / 2;
  expect(moveAlong(part, 0, 2, true).p[1]).toBeCloseTo(2);
  expect(moveAlong(part, 0, 2, false).p[0]).toBe(2);
  const copy = { ...initial[1], id: "copy" };
  expect(ambiguous([...initial, copy])).toBe(true);
  expect(() => parse(serialize([...initial, copy]))).toThrow();
});

import { seriesCircuit } from "./model";
it("transfers a series branch and rejects ambiguous components", () => {
  const source = make("ac", 0);
  source.circuit = { frequency: 78 };
  const parts = [
    source,
    make("capacitor", 1),
    make("inductor", 2),
    make("resistor", 3),
  ];
  expect(seriesCircuit(parse(serialize(parts)))).toEqual({
    frequency: 78,
    rms: 10,
    resistance: 10,
    inductance: 0.01,
    permeability: 1,
    capacitance: 0.001,
  });
  expect(() => seriesCircuit([...parts, source])).toThrow();
});
