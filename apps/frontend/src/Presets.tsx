import { useState } from "react";
import { FolderOpen } from "lucide-react";
import presets from "./presets.json";
import { make, useScene, type Kind } from "./model";
import { useLab, loadExperiment } from "./Lab";
export function Presets({ open }: { open: () => void }) {
  const [index, choose] = useState(0);
  const item = presets[index];
  const data = useLab((s) => s.data);
  function load() {
    const electron = data?.species["e−"];
    if (!electron) return;
    const parts = item.parts.map((o) => ({
      ...make(o.kind as Kind, o.x),
      current: "current" in o ? o.current : undefined,
    }));
    loadExperiment(
      JSON.stringify({
        parts,
        solver: parts.some((p) => p.current)
          ? "boris-filaments/1"
          : "boris-classical/1",
        config: {
          ...item.config,
          species: "e−",
          mass: electron.mass,
          charge: electron.charge,
          name: item.name,
        },
      }),
    );
    useScene.getState().commit(parts, parts[0]?.id ?? "");
    open();
  }
  return (
    <section className="presets">
      <div>
        <label>
          Experimento
          <select
            value={index}
            aria-label="Experimento"
            onChange={(e) => choose(Number(e.target.value))}
          >
            {presets.map((p, i) => (
              <option key={p.name} value={i}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <small>
          Elétron · {item.config.steps} passos · Δt {item.config.dt} s
        </small>
      </div>
      <div>
        {item.about}
        <small>Validação · {item.check}</small>
      </div>
      <div>
        <button disabled={!data} className="primary" onClick={load}>
          <FolderOpen />
          Carregar modelo
        </button>
        <small>
          Substitui a montagem e os parâmetros atuais. Salve antes de trocar.
        </small>
      </div>
    </section>
  );
}
