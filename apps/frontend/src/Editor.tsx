import { useState, useRef } from "react";
import {
  Undo2,
  Redo2,
  FilePlus2,
  FolderOpen,
  Save,
  Copy,
  Trash,
  Eye,
  EyeOff,
  Link2,
} from "lucide-react";
import { loadExperiment, saveExperiment } from "./Lab";
import {
  moveAlong,
  ambiguous,
  useScene,
  parse,
  make,
  attach,
  catalog,
  inlet,
  outlet,
  linked,
  type Kind,
  type Part,
} from "./model";
export function add(kind: Kind) {
  const { parts, commit } = useScene.getState();
  if (parts.length >= 100) return alert("Limite de 100 peças");
  const p = make(kind, 0);
  p.p[2] = parts.length ? Math.max(...parts.map((p) => p.p[2])) + 1.5 : 0;
  if (p.p[2] > 10000 || ambiguous([...parts, p]))
    return alert("Posição inicial indisponível.");
  commit([...parts, p], p.id);
}
export function Tools() {
  const { parts, past, future, undo, redo, commit } = useScene();
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="flex actions">
      <button title="Nova montagem" onClick={() => commit([], "")}>
        <FilePlus2 />
      </button>
      <button title="Abrir montagem" onClick={() => file.current?.click()}>
        <FolderOpen />
      </button>
      <input
        hidden
        type="file"
        accept=".json"
        ref={file}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            if (f.size > 250000) throw Error();
            const raw = await f.text();
            const data = parse(raw);
            loadExperiment(raw);
            commit(data, data[0]?.id ?? "");
          } catch {
            alert("Arquivo inválido, muito grande ou incompatível.");
          }
        }}
      />
      <button title="Desfazer" disabled={!past.length} onClick={undo}>
        <Undo2 />
      </button>
      <button title="Refazer" disabled={!future.length} onClick={redo}>
        <Redo2 />
      </button>
      <button
        className="save"
        title="Salvar montagem"
        onClick={() => {
          const json = saveExperiment(parts);
          if (!json)
            return alert("Verifique os parâmetros do solver antes de salvar.");
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([json], { type: "application/json" }),
          );
          a.download = "montagem.ark.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        }}
      >
        <Save />
        Salvar
      </button>
    </div>
  );
}
export function Edit({ part }: { part: Part }) {
  const { parts, commit } = useScene();
  const [snap, toggle] = useState(false);
  const [local, space] = useState(true);
  const [step, increment] = useState("0.25");
  const change = (p: Part) => {
    const next = parts.map((q) => (q.id === p.id ? p : q));
    if (ambiguous(next)) {
      alert("Uma porta axial não pode ter duas conexões.");
      return false;
    }
    commit(next);
    return true;
  };
  const targets = parts.filter(
    (p) =>
      p.id !== part.id &&
      outlet(p) &&
      !parts.some((q) => q.id !== part.id && linked(p, q)),
  );
  return (
    <>
      <div className="flex actions">
        <button
          title="Duplicar"
          disabled={parts.length >= 100}
          onClick={() => {
            const copy = structuredClone(part);
            copy.id = crypto.randomUUID();
            copy.p[2] += 1.5;
            if (copy.p[2] > 10000 || ambiguous([...parts, copy]))
              return alert(
                "Posição da cópia inválida. Mova a peça antes de duplicar.",
              );
            commit([...parts, copy], copy.id);
          }}
        >
          <Copy />
        </button>
        <button
          title="Visibilidade"
          onClick={() => change({ ...part, hidden: !part.hidden })}
        >
          {part.hidden ? <EyeOff /> : <Eye />}
        </button>
        <button
          title="Remover"
          onClick={() =>
            commit(
              parts
                .filter((p) => p.id !== part.id)
                .map((p) => ({
                  ...p,
                  parent: p.parent === part.id ? undefined : p.parent,
                  node:
                    p.node?.link === part.id
                      ? { ...p.node, link: "", conductance: 0 }
                      : p.node,
                })),
              "",
            )
          }
        >
          <Trash />
        </button>
      </div>
      {(["p", "a"] as const).map((k) => (
        <div key={k}>
          <h3>{k === "p" ? "Posição · m" : "Rotação · rad"}</h3>
          <div className="flex gap-1">
            {part[k].map((n, i) => (
              <label key={i} className="num">
                {"XYZ"[i]}
                <input
                  type="number"
                  aria-label={k + "XYZ"[i]}
                  key={part.id + ":" + n}
                  defaultValue={n}
                  step={k === "p" && snap ? 0.25 : 0.01}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const x = e.target.valueAsNumber;
                    if (!Number.isFinite(x) || Math.abs(x) > 9990) {
                      e.target.value = String(n);
                      return;
                    }
                    const v = structuredClone(part);
                    v[k][i] = snap && k === "p" ? Math.round(x * 4) / 4 : x;
                    e.target.value = String(v[k][i]);
                    if (n !== v[k][i] && !change(v)) e.target.value = String(n);
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      <label className="flex gap-2 mt-3 text-sm">
        <input
          type="checkbox"
          className="w-auto!"
          checked={snap}
          onChange={() => toggle(!snap)}
        />
        Ajustar a 0,25 m
      </label>
      <details className="jog">
        <summary>Deslocamento por eixo</summary>
        <label>
          Referência{" "}
          <select
            value={local ? "local" : "global"}
            onChange={(e) => space(e.target.value === "local")}
          >
            <option value="local">Local</option>
            <option value="global">Global</option>
          </select>
        </label>
        <label>
          Incremento · m{" "}
          <input
            type="number"
            min="0"
            step="any"
            value={step}
            onChange={(e) => increment(e.target.value)}
          />
        </label>
        <div className="flex actions">
          {["X", "Y", "Z"].map((axis, i) =>
            [-1, 1].map((sign) => (
              <button
                key={axis + sign}
                disabled={!(Number(step) > 0)}
                onClick={() => {
                  try {
                    change(moveAlong(part, i, Number(step) * sign, local));
                  } catch {
                    alert("Deslocamento fora da bancada.");
                  }
                }}
              >
                {sign > 0 ? "+" : "−"}
                {axis}
              </button>
            )),
          )}
        </div>
      </details>
      {inlet(part) && (
        <>
          <h3>Entrada axial</h3>
          <label className="flex items-center gap-2">
            <Link2 />
            <select
              aria-label="Conectar após"
              value={parts.find((p) => linked(p, part))?.id ?? ""}
              onChange={(e) => {
                const target = targets.find((t) => t.id === e.target.value);
                if (target)
                  try {
                    change(attach(target, part, parts));
                  } catch {
                    alert("Porta ocupada ou ambígua");
                  }
              }}
            >
              <option value="" disabled>
                Conectar após…
              </option>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {parts.indexOf(t) + 1} · {catalog[t.kind].name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </>
  );
}
