import { create } from "zustand";
import { useState } from "react";
import { Magnet, Scan } from "lucide-react";
import { make, useScene, type Part, type Vec } from "./model";

export function sources(parts: Part[]) {
  return parts
    .filter(
      (p) =>
        (p.kind === "coil" || p.kind === "helix" || p.kind === "loop") &&
        p.current,
    )
    .map(({ kind, p, a, current, shape }) => ({ kind, p, a, current, shape }));
}
type Survey = {
  probe_T: Vec;
  magnitude_T: number;
  min_T: number;
  max_T: number;
  masked: number;
  samples: number[][];
};
type FieldState = {
  survey?: Survey;
  probe: Vec;
  show: boolean;
  busy: boolean;
  error: string;
};
export const useField = create<FieldState>(() => ({
  probe: [0, 0, 0],
  show: true,
  busy: false,
  error: "",
}));
const set = useField.setState;
let requestId = 0;
function invalidate() {
  requestId++;
  set({ survey: undefined, busy: false, error: "" });
}
useScene.subscribe((s, prev) => {
  if (
    s.parts !== prev.parts &&
    JSON.stringify(sources(s.parts)) !== JSON.stringify(sources(prev.parts))
  )
    invalidate();
});
async function measure() {
  const id = ++requestId;
  const { probe } = useField.getState();
  const coils = sources(useScene.getState().parts);
  set({ busy: true, survey: undefined, error: "" });
  try {
    if (!probe.every((n) => Number.isFinite(n) && Math.abs(n) <= 1e4))
      throw Error("Use coordenadas entre −10 000 e 10 000 m.");
    if (!coils.length)
      throw Error("Defina uma corrente na espira ou no solenoide.");
    if (coils.length > 24)
      throw Error("Limite de 24 componentes com corrente.");
    const r = await fetch("/api/v1/field", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ probe, coils }),
    });
    const data = await r.json();
    if (!r.ok)
      throw Error(
        typeof data.detail === "string" ? data.detail : "Configuração inválida",
      );
    if (id === requestId) set({ survey: data, show: true });
  } catch (e) {
    if (id === requestId) set({ error: String(e) });
  } finally {
    if (id === requestId) set({ busy: false });
  }
}

export function Current({ part }: { part: Part }) {
  const { parts, commit } = useScene();
  const [error, warn] = useState("");
  return (
    <div className="profile">
      <h3>Corrente · A</h3>
      <input
        type="number"
        step="any"
        key={part.id + ":" + part.current}
        defaultValue={part.current ?? 0}
        aria-label="Corrente"
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const current = e.target.valueAsNumber;
          if (!Number.isFinite(current) || Math.abs(current) > 1e6) {
            e.target.value = String(part.current ?? 0);
            warn("Use um valor entre −10⁶ e 10⁶ A.");
            return;
          }
          warn("");
          if (current !== (part.current ?? 0))
            commit(
              parts.map((p) => (p.id === part.id ? { ...p, current } : p)),
            );
        }}
      />
      {error && <small role="alert">{error}</small>}
      <small>
        {part.kind === "helix"
          ? "Hélice fechada"
          : part.kind === "coil"
            ? "14 espiras · R 0,501 m"
            : "1 espira · R 0,591 m"}{" "}
        {part.kind === "helix" ? "· eixo Y local" : "· eixo X local"}
      </small>
      <small>
        {part.current ? "Campo ativo mesmo se oculto" : "Sem corrente"}
      </small>
    </div>
  );
}
export function FieldPanel() {
  const { survey, probe, busy, error, show } = useField();
  const [reset, setReset] = useState(0);
  const { parts, commit } = useScene();
  const count = sources(parts).length;
  function helmholtz() {
    const pair = [-1, 1].map((sign) => ({
      ...make("loop", (sign * 0.591) / 2),
      current: 1,
    }));
    commit(pair, pair[0].id);
    invalidate();
    set({ probe: [0, 0, 0] });
    setReset(reset + 1);
    void measure();
  }
  return (
    <section className="survey">
      <div>
        <strong>Campo das bobinas · {count} ativas</strong>
        <small>
          Somente correntes prescritas. O campo externo é somado na simulação.
        </small>
        <button
          onClick={helmholtz}
          title="Substitui a montagem. Use Desfazer para voltar."
        >
          <Magnet />
          Nova cena Helmholtz
        </button>
      </div>
      <div>
        <strong>Sonda · m</strong>
        <div className="flex gap-1">
          {probe.map((v, i) => (
            <label className="num" key={i + ":" + reset}>
              {"XYZ"[i]}
              <input
                type="number"
                step="any"
                defaultValue={Number.isFinite(v) ? v : ""}
                aria-label={"Sonda " + "XYZ"[i]}
                onChange={(e) => {
                  invalidate();
                  const p: Vec = [...probe];
                  p[i] = e.target.valueAsNumber;
                  set({ probe: p });
                }}
              />
            </label>
          ))}
        </div>
        <button onClick={measure} disabled={busy}>
          <Scan />
          {busy ? "Calculando…" : "Medir campo"}
        </button>
      </div>
      {error && <div role="alert">{error}</div>}
      {survey && (
        <>
          <div>
            <strong data-testid="magnitude">
              |B| = {survey.magnitude_T.toExponential(5)} T
            </strong>
            {survey.probe_T.map((x, i) => (
              <p key={i}>
                B{"xyz"[i]} <b>{x.toExponential(5)} T</b>
              </p>
            ))}
          </div>
          <div>
            <strong>Plano XY · passo 0,2 m</strong>
            <small>Comprimento ∝ √|B| · ciano a âmbar</small>
            <small>
              {survey.samples.length} pontos · {survey.masked} pontos excluídos
            </small>
            <small>
              {survey.min_T.toExponential(3)} a {survey.max_T.toExponential(3)}{" "}
              T
            </small>
            <button aria-pressed={show} onClick={() => set({ show: !show })}>
              {show ? "Ocultar vetores" : "Exibir vetores"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
