import { recipeOK, type Recipe } from "./Library";
import { create } from "zustand";
import modules from "./modules.json";
export const catalog = {
  arc: {
    name: "Câmara curva",
    group: "Geometria",
    length: 0,
    r: 0,
    color: "#83bdd4",
  },
  torus: {
    name: "Câmara toroidal",
    group: "Geometria",
    length: 0,
    r: 0,
    color: "#83bdd4",
  },
  helix: {
    name: "Bobina helicoidal",
    group: "Geometria",
    length: 0,
    r: 0,
    color: "#ee955c",
  },
  tube: {
    name: "Tubo de vácuo",
    group: "Estruturas",
    length: 1.4,
    r: 0.32,
    color: "#83bdd4",
  },
  chamber: {
    name: "Câmara cilíndrica",
    group: "Estruturas",
    length: 1.1,
    r: 0.53,
    color: "#94acbf",
  },
  coil: {
    name: "Solenoide",
    group: "Magnéticos",
    length: 1.45,
    r: 0.55,
    color: "#ee955c",
  },
  loop: {
    name: "Espira circular",
    group: "Magnéticos",
    length: 0.16,
    r: 0.64,
    color: "#efad73",
  },
  source: {
    name: "Emissor",
    group: "Partículas",
    length: 0.62,
    r: 0.39,
    color: "#5ba5ea",
  },
  detector: {
    name: "Detector",
    group: "Diagnóstico",
    length: 0.38,
    r: 0.46,
    color: "#4dd4bb",
  },
  ...modules,
};
export type Kind = keyof typeof catalog;
export type Vec = [number, number, number];
export type Shape = {
  major: number;
  minor: number;
  turns: number;
  arc: number;
};
export const curved = (kind: Kind) => ["arc", "torus", "helix"].includes(kind);
export function validShape(kind: Kind, g?: Shape) {
  if (!curved(kind)) return g === undefined;
  return (
    !!g &&
    [g.major, g.minor, g.turns, g.arc].every(Number.isFinite) &&
    g.major >= 0.5 &&
    g.major <= 3 &&
    g.minor >= 0.08 &&
    g.minor <= Math.min(1, g.major * 0.65) &&
    Number.isInteger(g.turns) &&
    g.turns >= 3 &&
    g.turns <= 20 &&
    g.arc >= 15 &&
    g.arc <= 360 &&
    (kind === "arc" || g.arc === 360)
  );
}
export type Port = {
  link: string;
  conductance: number;
  cooling: number;
  resistance: number;
  heat: number;
  capacity: number;
  mass: number;
};
export const portDefaults: Port = {
  link: "",
  conductance: 0,
  cooling: 0,
  resistance: 0,
  heat: 0,
  capacity: 100,
  mass: 0,
};
export const modular = (kind: Kind) => Object.hasOwn(modules, kind);
export const acParameters = {
  ac: { rms: 10, frequency: 50 },
  inductor: { inductance: 0.01, permeability: 1 },
  capacitor: { capacitance: 0.001 },
};
export function seriesCircuit(parts: Part[]) {
  const result: Record<string, number> = {};
  for (const kind of ["ac", "inductor", "capacitor", "resistor"] as const) {
    const components = parts.filter((p) => p.kind === kind);
    if (components.length !== 1)
      throw Error(
        "Adicione exatamente uma peça de cada tipo na bancada · Fonte CA, Indutor, Capacitor e Resistor.",
      );
    const p = components[0];
    if (kind === "resistor") {
      if (!p.node?.resistance)
        throw Error("Defina uma resistência positiva na carga do resistor.");
      result.resistance = p.node.resistance;
    } else Object.assign(result, acParameters[kind], p.circuit);
  }
  return result;
}
export type Part = {
  circuit?: Record<string, number>;
  parent?: string;
  node?: Port;
  shape?: Shape;
  id: string;
  kind: Kind;
  p: Vec;
  a: Vec;
  hidden: boolean;
  current?: number;
  material?: string;
  density?: number;
  recipe?: Recipe;
  temperature?: number;
};
export const make = (kind: Kind, x: number): Part => ({
  kind,
  node: modular(kind)
    ? {
        ...portDefaults,
        resistance: ["load", "resistor"].includes(kind) ? 10 : 0,
        cooling: ["sink", "channel", "exchanger"].includes(kind) ? 2 : 0,
        heat: kind === "heater" ? 5 : 0,
      }
    : undefined,
  id: crypto.randomUUID(),
  p: [x, 0, 0],
  a: [0, 0, 0],
  hidden: false,
  shape: curved(kind)
    ? {
        major: 1.2,
        minor: kind === "helix" ? 0.36 : 0.24,
        turns: 12,
        arc: kind === "arc" ? 120 : 360,
      }
    : undefined,
});
export const initial = [
  make("source", -2.435),
  make("tube", -1.425),
  make("coil", 0),
  make("tube", 1.425),
  make("detector", 2.315),
];
import { Euler, Vector3 } from "three";
export function parse(raw: string) {
  const doc = JSON.parse(raw);
  const valid = (v: number[]) =>
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((x) => Number.isFinite(x) && Math.abs(x) <= 10000);
  if (
    doc.schema !== 1 ||
    !Array.isArray(doc.parts) ||
    doc.parts.length > 100 ||
    !doc.parts.every(
      (p: Part) =>
        p &&
        typeof p.kind === "string" &&
        Object.hasOwn(catalog, p.kind) &&
        typeof p.id === "string" &&
        p.id.length > 0 &&
        p.id.length <= 80 &&
        typeof p.hidden === "boolean" &&
        validShape(p.kind, p.shape) &&
        (p.current === undefined ||
          ((p.kind === "loop" || p.kind === "coil" || p.kind === "helix") &&
            Number.isFinite(p.current) &&
            Math.abs(p.current) <= 1e6)) &&
        (p.material === undefined ||
          (typeof p.material === "string" &&
            p.material.length < 60 &&
            !Object.hasOwn(Object.prototype, p.material))) &&
        (p.density === undefined ||
          (p.material === "custom" &&
            Number.isFinite(p.density) &&
            p.density > 0)) &&
        (p.recipe === undefined ||
          (p.material === "custom" &&
            recipeOK(p.recipe) &&
            p.recipe.density === p.density)) &&
        (p.temperature === undefined ||
          (Number.isFinite(p.temperature) &&
            p.temperature > 0 &&
            p.temperature <= 1e9)) &&
        valid(p.a) &&
        valid(p.p),
    ) ||
    !validGroups(doc.parts) ||
    ambiguous(doc.parts) ||
    new Set(doc.parts.map((p: Part) => p.id)).size !== doc.parts.length
  )
    throw Error("Montagem inválida");
  return doc.parts as Part[];
}
export const serialize = (parts: Part[]) =>
  JSON.stringify({ schema: 1, parts }, null, 2);
const axis = (part: Part) =>
  new Vector3(1, 0, 0).applyEuler(new Euler(...part.a));
function port(part: Part, side: number) {
  return new Vector3(...part.p).addScaledVector(
    axis(part),
    (side * catalog[part.kind].length) / 2,
  );
}
export const inlet = (p: Part) =>
  !modular(p.kind) && !curved(p.kind) && !["source", "loop"].includes(p.kind);
export const outlet = (p: Part) =>
  !modular(p.kind) && !curved(p.kind) && !["detector", "loop"].includes(p.kind);
export function linked(a: Part, b: Part) {
  return (
    a.id !== b.id &&
    outlet(a) &&
    inlet(b) &&
    axis(a).dot(axis(b)) > 1 - 1e-10 &&
    port(a, 1).distanceTo(port(b, -1)) < 1e-7
  );
}
export function attach(a: Part, b: Part, parts: Part[]) {
  if (
    !outlet(a) ||
    !inlet(b) ||
    a.id === b.id ||
    parts.some((p) => p.id !== b.id && linked(a, p))
  )
    throw Error("Porta incompatível ou ocupada");
  const next = {
    ...b,
    a: [...a.a] as Vec,
    p: port(a, 1)
      .addScaledVector(axis(a), catalog[b.kind].length / 2)
      .toArray(),
  };
  if (
    parts.some(
      (p) =>
        p.id !== a.id &&
        p.id !== b.id &&
        (linked(p, next) ||
          (linked(next, p) &&
            parts.some((q) => q.id !== b.id && linked(q, p)))),
    )
  )
    throw Error("Conexão ambígua");
  return next;
}
export function validGroups(parts: Part[]) {
  const ids = new Map(parts.map((p) => [p.id, p]));
  return parts.every((p) => {
    let current = p;
    const seen = new Set<string>();
    while (current.parent !== undefined) {
      if (seen.has(current.id) || !ids.has(current.parent)) return false;
      seen.add(current.id);
      current = ids.get(current.parent)!;
    }
    if (p.circuit !== undefined) {
      const fields = acParameters[p.kind as keyof typeof acParameters];
      if (
        !fields ||
        !p.circuit ||
        Array.isArray(p.circuit) ||
        typeof p.circuit !== "object" ||
        !Object.entries(p.circuit).every(
          ([k, v]) => Object.hasOwn(fields, k) && Number.isFinite(v) && v >= 0,
        )
      )
        return false;
    }
    const node = p.node;
    return (
      node === undefined ||
      (!!node &&
        typeof node.link === "string" &&
        (!node.link || (node.link !== p.id && !!ids.get(node.link)?.node)) &&
        Object.keys(portDefaults).every(
          (k) => k === "link" || Number.isFinite(node[k as keyof Port]),
        ))
    );
  });
}
export function moveAlong(
  part: Part,
  axis: number,
  distance: number,
  local: boolean,
): Part {
  const delta = new Vector3().setComponent(axis, distance);
  if (local) delta.applyEuler(new Euler(...part.a));
  const p = new Vector3(...part.p).add(delta).toArray();
  if (!p.every((v) => Number.isFinite(v) && Math.abs(v) <= 10000))
    throw Error("Deslocamento fora da bancada.");
  return { ...part, p };
}
export function ambiguous(parts: Part[]) {
  return parts.some(
    (a) =>
      parts.filter((b) => linked(a, b)).length > 1 ||
      parts.filter((b) => linked(b, a)).length > 1,
  );
}
type Store = {
  parts: Part[];
  selected: string;
  select: (id: string) => void;
  past: Part[][];
  future: Part[][];
  commit: (parts: Part[], selected?: string) => void;
  undo: () => void;
  redo: () => void;
};
function restore() {
  try {
    return parse(localStorage.getItem("ark.draft") || "");
  } catch {
    return initial;
  }
}
const parts = restore();
export const useScene = create<Store>((set) => ({
  parts,
  selected: parts[2]?.id ?? parts[0]?.id ?? "",
  select: (selected) => set({ selected }),
  past: [],
  future: [],
  commit: (parts, selected) =>
    set((s) => ({
      parts,
      selected: selected ?? s.selected,
      past: [...s.past.slice(-49), s.parts],
      future: [],
    })),
  undo: () =>
    set((s) =>
      s.past.length
        ? {
            parts: s.past.at(-1)!,
            selected: s.past.at(-1)!.some((p) => p.id === s.selected)
              ? s.selected
              : (s.past.at(-1)![0]?.id ?? ""),
            past: s.past.slice(0, -1),
            future: [s.parts, ...s.future],
          }
        : s,
    ),
  redo: () =>
    set((s) =>
      s.future.length
        ? {
            parts: s.future[0],
            selected: s.future[0].some((p) => p.id === s.selected)
              ? s.selected
              : (s.future[0][0]?.id ?? ""),
            future: s.future.slice(1),
            past: [...s.past, s.parts],
          }
        : s,
    ),
}));

// Explicit series convention, no assumption of electrical contact from visual overlap.
export function seriesNetlist(parts: Part[]) {
  const visible = parts.filter((p) => !p.hidden);
  const sources = visible.filter((p) => p.kind === "ac");
  const passive = visible
    .filter((p) => ["resistor", "capacitor", "inductor"].includes(p.kind))
    .sort((a, b) => a.p[0] - b.p[0]);
  if (sources.length !== 1 || !passive.length || passive.length > 63)
    throw Error("Mostre uma fonte CA e entre 1 e 63 componentes R, L ou C.");
  const source = { ...acParameters.ac, ...sources[0].circuit };
  const lines = passive.map((p, i) => {
    const inductance = { ...acParameters.inductor, ...p.circuit };
    const value =
      p.kind === "resistor"
        ? p.node?.resistance
        : p.kind === "capacitor"
          ? { ...acParameters.capacitor, ...p.circuit }.capacitance
          : inductance.inductance * inductance.permeability;
    if (!value || value < 1e-12 || value > 1e9)
      throw Error("Revise os valores dos componentes passivos.");
    const name =
      p.kind === "resistor" ? "R" : p.kind === "capacitor" ? "C" : "L";
    return [
      name + (i + 1),
      i + 1,
      i + 1 === passive.length ? 0 : i + 2,
      value,
    ].join(" ");
  });
  return {
    frequency: source.frequency,
    probe: passive.length,
    netlist: ["V1 1 0 " + source.rms, ...lines].join("\n"),
  };
}
