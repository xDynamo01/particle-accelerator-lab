"""Separate local archive for studies with different axes and sample schemas."""

import io
import itertools
import json
from datetime import UTC, datetime
from uuid import uuid4

import archive
import concept
import energy
import ensemble
import h5py  # type: ignore[import-untyped]
import numpy as np
import plasma
import scipy
import sweep
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import Column, LargeBinary, String, Table, select

router = APIRouter(prefix="/api/v1/studies")
table = Table(
    "studies",
    archive.metadata,
    Column("id", String, primary_key=True),
    Column("mode", String),
    Column("created", String),
    Column("image", LargeBinary),
)


def encode(record: dict) -> bytes:
    stream = io.BytesIO()
    with h5py.File(stream, "w") as file:
        file.attrs["format"] = "ark-study/1"
        meta = record.copy()
        for name in [
            "samples",
            "density",
            "phase",
            "field",
            "potential",
            "ac",
            "thermal",
            "magnetic",
        ]:
            if name in meta:
                ds = file.create_dataset(
                    name,
                    data=np.asarray(meta.pop(name), dtype="<f8"),
                    compression="gzip",
                    fletcher32=True,
                )
                if name == "samples":
                    ds.attrs["columns"] = ",".join(record["columns"])
        file.create_dataset(
            "metadata", data=json.dumps(meta, ensure_ascii=False, allow_nan=False)
        )
    return stream.getvalue()


def decode(image: bytes) -> dict:
    with archive.validated(image, "ark-study/1") as file:
        if "samples" not in file:
            raise archive.CorruptImage()
        return {
            **json.loads(file["metadata"][()]),
            **{k: file[k][:].tolist() for k in file if k != "metadata"},
        }


def save(
    mode: str, data: BaseModel, result: dict, identifier: str | None = None
) -> dict:
    identifier = identifier or uuid4().hex
    stamp = datetime.now(UTC).isoformat()
    record = {
        **result,
        "id": identifier,
        "created": stamp,
        "mode": mode,
        "app_version": "1.5.2",
        "inputs": data.model_dump(),
        "numpy": np.__version__,
        "scipy": scipy.__version__,
    }
    with archive.database().begin() as conn:
        conn.execute(
            table.insert().values(
                id=identifier, mode=mode, created=stamp, image=encode(record)
            )
        )
    return record


@router.get("")
def recent(mode: str) -> list:
    with archive.database().connect() as conn:
        query = (
            select(table.c.id, table.c.created)
            .where(table.c.mode == mode)
            .order_by(table.c.created.desc())
            .limit(100)
        )
        return [dict(row) for row in conn.execute(query).mappings()]


def image_for(key: str) -> bytes:
    with archive.database().connect() as conn:
        data = conn.scalar(select(table.c.image).where(table.c.id == key))
    if data is None:
        raise HTTPException(404, "Estudo não encontrado.")
    return data


@router.get("/{key}")
def read(key: str) -> dict:
    return decode(image_for(key))


def report(record: dict) -> bytes:
    end = record["samples"][-1]
    lines = [f"# Particle Accelerator Lab · {record['model']}", "", record["created"], ""]
    if record["mode"] == "composite":
        lines += [
            f"Malha A/B/C · pico {record['peak']:.7g} K · resíduo {record['error']:.5g} J. Vazios exibidos à temperatura ambiente."
        ]
    elif record["mode"] == "relay":
        lines += [
            f"Banco de relés idealizados · dissipação acumulada {record['loss']:.7g} J/m³. Verifique o fechamento do ciclo."
        ]
    elif record["mode"] == "transient":
        lines += [
            f"Degrau CC · sonda final {end[1]:.7g} V · resíduo nodal {record['error']:.5g} A."
        ]
    elif record["mode"] == "pair":
        lines += [
            f"PIC eletrostático normalizado · deriva de energia {record['drift']:.5%}. Duas espécies móveis, sem reações."
        ]
    elif record["mode"] == "csda":
        lines += [
            "## Perda contínua entre energias tabeladas",
            f"Percurso mássico {record['path']:.7g} g/cm² · perda {record['loss']:.7g} MeV · {record['points']} pares informados.",
            "Tabela fornecida pelo usuário, sem autenticação. O percurso não mede profundidade projetada.",
        ]
    elif record["mode"] == "mesh":
        lines += [
            "## Rede em regime senoidal",
            f"Perdas {record['loss']:.7g} W · resíduo nodal máximo {record['error']:.6g} A",
            "|Ramo|V eficaz|A eficaz|W|var|Fase I (°)|",
            "|---|---|---|---|---|---|",
        ]
        lines += ["|" + "|".join(map(str, row)) + "|" for row in record["branches"]]
    elif record["mode"] == "motor":
        lines += [
            "## Motor CC com fluxo não linear",
            f"Trabalho na carga {record['output']:.6g} J · rendimento integrado {record['efficiency']:.5%} · resíduo {record['error']:.4g} J",
        ]
        if record["model"] == "motor-memory/1":
            lines.append(
                f"Dissipação de memória {end[11]:.7g} J. O rendimento inclui a energia inicial disponível."
            )
    elif record["mode"] == "box":
        lines += [
            "## Condução em bloco",
            f"Máxima {record['peak']:.6g} K · resíduo {record['error']:.5g} J. Faces isotérmicas.",
        ]
    elif record["mode"] == "empic":
        lines += [
            "## PIC eletromagnético periódico",
            f"ω/ωp {record['omega']:.7g} · referência {record['reference']:.7g} · deriva {record['drift']:.5%} · resíduo de Gauss {record['error']:.4g}. Íons fixos, referência fria, {record.get('streams', 1)} feixe(s) por célula, sem colisões.",
        ]
    elif record["mode"] == "grid":
        p = record["inputs"]
        lines += [
            f"## {p['mode']} · {p['axis']} · parte {p['part']} de {p['parts']}",
            "Maior pontuação primeiro. Ordem zero indica exclusão.",
            "|Ponto|Valor|Pontuação|Diagnóstico|Elegível|Ordem local|",
            "|---|---|---|---|---|---|",
        ]
        lines += [
            "|" + "|".join(f"{x:.9g}" for x in row) + "|" for row in record["samples"]
        ]
    elif record["mode"] == "ac":
        lines += [
            "## RLC série e condução axial",
            f"Corrente eficaz {record['amps']:.7g} A · potência ativa {record['power']:.7g} W · reativa {record['reactive']:.7g} var · fator de potência {record['factor']:.7g}",
            f"Pico {record['peak']:.7g} K · resíduo {record['error']:.7g} J. Potência média, extremidades isotérmicas e propriedades constantes.",
        ]
    elif record["mode"] == "em":
        lines += [
            "## Onda transversal em plasma frio",
            f"ω/ωp {record['omega']:.7g} · referência {record['reference']:.7g} · deriva {record['drift']:.5%}",
            "Modo único linear de Maxwell e fluido eletrônico, sem colisões.",
        ]
    elif record["mode"] == "pic":
        lines += [
            "## Plasma frio 3D periódico",
            f"ω/ωp {record['omega']:.7g} · deriva de energia {record['drift']:.5%} · defeito de carga {record['defect']:.4g}",
            f"Cargas positivas · {record['inputs'].get('ions', 'Fixos')} · referência {record.get('reference', 1):.6g}. Modo eletrostático. Potencial em V com média nula.",
        ]
    elif record["mode"] == "network":
        lines += [
            "## Rede eletrotérmica",
            f"Consumo {record['total_W']:.8g} W · resíduo máximo {record['residual_J']:.8g} J",
            "Barramento ideal DC. Capacidades constantes, contatos lineares e ambiente prescrito.",
            *[f"- Nó {i + 1} · {value:.8g} K" for i, value in enumerate(end[1:-2])],
        ]
    elif record["mode"] == "sweep":
        lines += sweep.summary(record)
    elif record["mode"] == "concept":
        lines += concept.summary(record)
    elif record["mode"] == "ensemble":
        lines += [
            "## Partículas independentes",
            "",
            f"- Ativas {int(end[1])} · perdidas {int(end[2])}",
            f"- Energia cinética ativa {end[3]:.8g} J",
            "",
            f"Fronteira {record['inputs'].get('boundary', 'Absorção')} · espalhamento isotrópico {record['inputs'].get('scattering', 0)} Hz. Sem campo coletivo. Contagens por face na ordem −X, +X, −Y, +Y, −Z, +Z.",
            "",
        ]
        for group in record["species"]:
            lines.append(
                f"- {group['name']} · {group['initial']} iniciais, {group['remaining']} finais · {group['faces']} · colisões de pares {group.get('collisions', 0)}"
            )
    elif record["mode"] == "plasma":
        lines += [
            "## Vlasov–Poisson 1D1V",
            "",
            f"- Frequência normalizada {record['omega']:.8g}",
            f"- Amortecimento normalizado {record['gamma']:.8g}",
            f"- Resíduo relativo do ajuste {record['fit_error']:.6g}",
            f"- Desvio de massa {record['mass_error']:.6g}",
            f"- Deriva energética relativa à energia elétrica inicial {record['wave_error']:.5%}",
            "",
            "Íons imóveis, sem colisões. Não estima confinamento nem ganho de fusão.",
        ]
    else:
        lines += [
            "## Energia e calor",
            "",
            f"- Temperatura máxima {record['peak_temperature']:.8g} K",
            f"- Potência de pico da rede {record['peak_draw']:.8g} W",
            f"- Resíduo máximo {record['max_residual']:.6g} J",
            f"- Limite da rede excedido {'sim' if record['over_power'] else 'não'}",
            f"- Limite térmico atingido em {record['crossing']:.6g} s"
            if record["crossing"] is not None
            else "- Limite térmico não atingido.",
            "",
            "Corpo isotérmico e parâmetros hipotéticos. Sem fonte nuclear.",
            "",
            "| Termo | Energia (J) |",
            "|---|---:|",
        ]
        for label, value in zip(
            [
                "Rede",
                "Reserva liberada líquida",
                "Trabalho útil",
                "Bomba",
                "Perda no armazenamento",
                "Variação térmica",
                "Transferência ao ambiente",
            ],
            [end[5], record["inputs"]["stored"] - end[2], *end[6:11]],
            strict=True,
        ):
            lines.append(f"| {label} | {value:.10g} |")
    lines += [
        "",
        f"Aplicação {record.get('app_version', 'anterior a 1.0.1')} · tempo do solver (s) {record.get('runtime_s', 'não medido')}",
        "## Entradas",
        "",
        "    " + json.dumps(record["inputs"], ensure_ascii=False),
        "",
        f"NumPy {record['numpy']} · SciPy {record['scipy']} · {record['id']}",
    ]
    return ("\n".join(lines) + "\n").encode("utf8")


@router.get("/{key}/export/{fmt}")
def export(key: str, fmt: str) -> Response:
    image = image_for(key)
    if fmt == "h5":
        decode(image)
        content = image
        mime = "application/x-hdf5"
    elif fmt == "md":
        content = report(decode(image))
        mime = "text/markdown"
    elif fmt == "csv":
        record = decode(image)
        content = (
            "\n".join(
                ",".join(map(str, row))
                for row in itertools.chain([record["columns"]], record["samples"])
            )
            + "\n"
        ).encode()
        mime = "text/csv"
    else:
        raise HTTPException(404, "Formato desconhecido.")
    return Response(
        content,
        media_type=mime,
        headers={"Content-Disposition": f'attachment; filename="ark-{key[:10]}.{fmt}"'},
    )


@router.post("/ensemble")
def particles(data: ensemble.Ensemble) -> dict:
    try:
        return save("ensemble", data, ensemble.simulate(data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("/plasma")
def electrostatic(data: plasma.Plasma) -> dict:
    try:
        return save("plasma", data, plasma.simulate(data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("/sweep")
def batch(data: sweep.Batch) -> dict:
    try:
        return save("sweep", data, sweep.optimize(data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("/concept")
def design(data: concept.Concept) -> dict:
    try:
        return save("concept", data, concept.simulate(data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.post("/energy")
def thermal(data: energy.Energy) -> dict:
    try:
        return save("energy", data, energy.simulate(data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
