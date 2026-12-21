import { useEffect, useState } from "react";
import type { Part } from "./model";
export type Recipe = { label: string; density: number; law?: number[] };
export const labelOK = (s: string) =>
  typeof s === "string" && s.trim().length > 0 && s.length <= 40;
export function recipeOK(r: Recipe) {
  return (
    !!r &&
    labelOK(r.label) &&
    Number.isFinite(r.density) &&
    r.density > 0 &&
    r.density <= 1e15 &&
    (r.law === undefined ||
      (Array.isArray(r.law) &&
        r.law.length === 4 &&
        r.law.every((n) => Number.isFinite(n) && n > 0 && n <= 1e12) &&
        r.law[0] < r.law[2]))
  );
}
export function Library<T extends { label: string }>({
  kind,
  valid,
  apply,
}: {
  kind: string;
  valid: (item: T) => boolean;
  apply: (item: T) => void;
}) {
  const list = read<T>(kind).filter(valid);
  if (!list.length) return null;
  return (
    <select
      value=""
      aria-label={"Reutilizar " + kind}
      onChange={(e) => apply(list[Number(e.target.value)])}
    >
      <option value="" disabled>
        Reutilizar {kind}
      </option>
      {list.map((r, i) => (
        <option key={r.label} value={i}>
          {r.label} · hipotético
        </option>
      ))}
    </select>
  );
}
function read<T>(key: string): T[] {
  try {
    const a = JSON.parse(localStorage.getItem("ark." + key) || "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export function remember<T extends { label: string }>(kind: string, item: T) {
  localStorage.setItem(
    "ark." + kind,
    JSON.stringify(
      [item, ...read<T>(kind).filter((r) => r.label !== item.label)].slice(
        0,
        100,
      ),
    ),
  );
}
export function Capacity({
  part,
  change,
}: {
  part: Part;
  change: (temperature: number) => void;
}) {
  const t = part.temperature ?? 300;
  const material = part.material ?? "";
  const limit: Record<string, number> = {
    Cobre: 1358,
    Alumínio: 933,
    Ferro: 700,
    Níquel: 600,
    Tungstênio: 1900,
  };
  const copper = Object.hasOwn(limit, material);
  const law = part.recipe?.law;
  const [cp, set] = useState<number>();
  useEffect(() => {
    let active = true;
    set(undefined);
    if (copper)
      fetch(
        "/api/v1/capacity?name=" +
          encodeURIComponent(material) +
          "&temperature_K=" +
          t,
      )
        .then((r) => (r.ok ? r.json() : undefined))
        .then((d) => {
          if (active) set(d?.cp_J_kgK);
        })
        .catch(() => {
          if (active) set(undefined);
        });
    if (law) {
      const [a, x, b, y] = law;
      if (t >= a && t <= b) set(x + ((y - x) * (t - a)) / (b - a));
    }
    return () => {
      active = false;
    };
  }, [copper, material, t, law]);

  return (
    <div className="profile">
      <label>
        Temperatura · K
        <input
          aria-label="Temperatura"
          key={t}
          type="number"
          defaultValue={t}
          onBlur={(e) => {
            const n = e.target.valueAsNumber;
            if (n > 0 && n <= 1e9) change(n);
            else e.target.value = String(t);
          }}
        />
      </label>
      <small>
        {cp === undefined
          ? "Sem valor válido de Cp"
          : "Cp = " + cp.toFixed(2) + " J/(kg·K)"}
      </small>
      <small>
        {copper
          ? "NIST · Shomate · 298–" + limit[material] + " K"
          : !law
            ? "Calor específico desconhecido"
            : "Hipotético · linear · " + law?.[0] + "–" + law?.[2] + " K"}
      </small>
    </div>
  );
}
