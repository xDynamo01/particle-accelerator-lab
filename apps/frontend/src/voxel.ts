import { Euler, Quaternion, Vector3 } from "three";
import { catalog, type Part } from "./model";

// Include a cell if one of eight interior quadrature points hits a solid.
export function voxelize(parts: Part[], n = 8) {
  if (!Number.isInteger(n) || n < 2 || n > 16)
    throw Error("Escolha de 2 a 16 células por eixo.");
  const solids = parts
    .filter(
      (p) =>
        !p.hidden &&
        [
          "source",
          "tube",
          "detector",
          "coil",
          "loop",
          "chamber",
          "arc",
          "torus",
        ].includes(p.kind),
    )
    .map((p) => {
      const { length, r } = catalog[p.kind];
      return {
        curve: p.shape,
        center: new Vector3(...p.p),
        inverse: new Quaternion().setFromEuler(new Euler(...p.a)).invert(),
        half: length / 2,
        r,
        group: p.shape ? "C" : ["loop", "coil"].includes(p.kind) ? "A" : "B",
      };
    })
    .sort((a, b) => a.group.localeCompare(b.group));
  if (!solids.length) throw Error("Mostre ao menos uma peça compatível.");
  const min = new Vector3(Infinity, Infinity, Infinity),
    max = min.clone().negate();
  for (const s of solids) {
    if (s.curve) {
      const radius = s.curve.major + s.curve.minor;
      min.min(s.center.clone().addScalar(-radius));
      max.max(s.center.clone().addScalar(radius));
      continue;
    }
    const axis = new Vector3(1, 0, 0).applyQuaternion(
      s.inverse.clone().invert(),
    );
    const extent = new Vector3(
      ...axis
        .toArray()
        .map(
          (x) => Math.abs(x) * s.half + Math.sqrt(Math.max(0, 1 - x * x)) * s.r,
        ),
    );
    min.min(s.center.clone().sub(extent));
    max.max(s.center.clone().add(extent));
  }
  const pitch = Math.max(...max.clone().sub(min).toArray()) / n;
  const origin = min
    .add(max)
    .multiplyScalar(0.5)
    .addScalar((-n / 2) * pitch);
  const represented = new Set();
  const rows = Array.from({ length: n * n }, (_, i) =>
    Array.from({ length: n }, (_, x) => {
      const cell = new Vector3(x, i % n, Math.floor(i / n));
      for (const s of solids)
        for (let q = 0; q < 8; q++) {
          const point = new Vector3(q & 1, (q >> 1) & 1, q >> 2)
            .multiplyScalar(0.5)
            .addScalar(0.25)
            .add(cell)
            .multiplyScalar(pitch)
            .add(origin)
            .sub(s.center)
            .applyQuaternion(s.inverse);
          if (
            s.curve
              ? Math.hypot(
                  Math.hypot(point.x, point.z) - s.curve.major,
                  point.y,
                ) <= s.curve.minor &&
                ((Math.atan2(point.z, point.x) * 180) / Math.PI + 360) % 360 <=
                  s.curve.arc
              : Math.abs(point.x) <= s.half &&
                Math.hypot(point.y, point.z) <= s.r
          ) {
            represented.add(s);
            return s.group;
          }
        }
      return ".";
    }).join(""),
  );
  if (!represented.size)
    throw Error("Nenhuma célula ocupada. Aproxime as peças.");
  return {
    mask: rows.join("\n"),
    pitch,
    initial: "uniform",
    skipped: parts.filter((p) => !p.hidden).length - represented.size,
  };
}
