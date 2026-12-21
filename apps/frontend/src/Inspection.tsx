import { create } from "zustand";
import { catalog, useScene, type Vec } from "./model";

export const views: Record<string, Vec> = {
  Oblíqua: [4, 3.1, 7],
  Frontal: [0, 0, 9],
  Lateral: [9, 0, 0],
  Superior: [0, 9, 0.0001],
};
const defaults = {
  camera: "Oblíqua",
  cut: "",
  offset: 0,
  opacity: 1,
  spread: 0,
  target: "",
  open: false,
};
export const useInspection = create<typeof defaults>(() => defaults);
const update = useInspection.setState;
export function Inspection({ recording }: { recording: boolean }) {
  const { open, camera, cut, offset, opacity, spread, target } =
    useInspection();
  const { parts, selected } = useScene();
  const a = parts.find((p) => p.id === selected);
  const b = parts.find((p) => p.id === target);
  return (
    <>
      {spread > 0 && (
        <small className="spread-note">
          Vista explodida · resultados 3D ocultos
        </small>
      )}
      {open && (
        <section className="inspection" aria-label="Inspeção da cena">
          <label>
            Vista
            <select
              aria-label="Vista"
              value={camera}
              disabled={recording}
              onChange={(e) => update({ camera: e.target.value })}
            >
              {Object.keys(views).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Plano de corte
            <select
              value={cut}
              onChange={(e) => update({ cut: e.target.value })}
            >
              <option value="">Sem corte</option>
              {["XY", "XZ", "YZ"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {cut && (
            <label>
              Cota · m
              <input
                type="number"
                step=".05"
                value={offset}
                onChange={(e) => {
                  if (Number.isFinite(e.target.valueAsNumber))
                    update({ offset: e.target.valueAsNumber });
                }}
              />
            </label>
          )}
          <label>
            Opacidade
            <input
              type="range"
              min=".1"
              max="1"
              step=".05"
              value={opacity}
              onChange={(e) => update({ opacity: e.target.valueAsNumber })}
            />
          </label>
          <label>
            Explodir
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={spread}
              onChange={(e) => update({ spread: e.target.valueAsNumber })}
            />
          </label>
          {a ? (
            <>
              <label>
                Medir até
                <select
                  value={target === selected ? "" : target}
                  onChange={(e) => update({ target: e.target.value })}
                >
                  <option value="">Escolher peça</option>
                  {parts.map(
                    (p, i) =>
                      p.id !== selected && (
                        <option value={p.id} key={p.id}>
                          {i + 1} · {catalog[p.kind].name}
                        </option>
                      ),
                  )}
                </select>
              </label>
              {b && a !== b && (
                <output>
                  Entre origens ·{" "}
                  {Math.hypot(...a.p.map((x, i) => x - b.p[i])).toPrecision(6)}{" "}
                  m
                </output>
              )}
            </>
          ) : (
            <small>Selecione uma peça para medir.</small>
          )}
          <button
            disabled={recording}
            onClick={() => update({ ...defaults, open: true })}
          >
            Redefinir vista
          </button>
        </section>
      )}
    </>
  );
}
