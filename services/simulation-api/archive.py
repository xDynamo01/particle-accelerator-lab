"""Local run ledger. SQLite commits metadata and a complete HDF5 image atomically."""

import io
import itertools
import json
import os
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from uuid import uuid4

import h5py  # type: ignore[import-untyped]
import numpy as np
import scipy
from magnetics import Windings
from science import solve
from sqlalchemy import (
    Column,
    LargeBinary,
    MetaData,
    String,
    Table,
    create_engine,
    select,
)
from sqlalchemy.engine import Engine
from sqlalchemy.pool import NullPool

COLUMNS = "t_s,x_m,y_m,z_m,vx_m_s,vy_m_s,vz_m_s,K_J"
metadata = MetaData()
runs = Table(
    "runs",
    metadata,
    Column("id", String, primary_key=True),
    Column("created", String),
    Column("label", String),
    Column("image", LargeBinary),
)


@lru_cache
def database() -> Engine:
    path = Path(os.getenv("ARK_DB", "experiments/runs.sqlite3")).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    db = create_engine("sqlite:///" + path.as_posix(), poolclass=NullPool)
    metadata.create_all(db)
    return db


def encode(record: dict) -> bytes:
    stream = io.BytesIO()
    with h5py.File(stream, "w") as file:
        file.attrs["format"] = "ark-runs/1"
        for key, data in record.items():
            group = file.create_group(key)
            series = group.create_dataset(
                "samples",
                data=np.asarray(data["samples"], dtype="<f8"),
                compression="gzip",
                fletcher32=True,
            )
            series.attrs["columns"] = COLUMNS
            group.create_dataset(
                "metadata",
                data=json.dumps(
                    {k: v for k, v in data.items() if k != "samples"},
                    ensure_ascii=False,
                    allow_nan=False,
                ),
            )
    return stream.getvalue()


def save(
    inputs: dict,
    experiment: str,
    result: dict,
    version: str,
    identifier: str | None = None,
) -> str:
    doc = json.loads(experiment)
    if (
        not isinstance(doc, dict)
        or not isinstance(doc.get("config"), dict)
        or not isinstance(doc.get("parts"), list)
    ):
        raise ValueError("Experimento inválido")  # noqa: TRY004 -- malformed JSON document
    if len(doc["parts"]) > 100 or any(not isinstance(p, dict) for p in doc["parts"]):
        raise ValueError("Montagem inválida")
    coils = [
        {k: part.get(k) for k in ("kind", "current", "a", "p", "shape")}
        for part in doc["parts"]
        if part.get("current")
    ]
    if coils != inputs["coils"]:
        raise ValueError("Fontes diferentes da montagem")
    config = doc["config"]
    if (
        any(config.get(k) != v for k, v in inputs.items() if k != "coils")
        or doc.get("solver") != result["model"]
    ):
        raise ValueError("Entradas divergentes")
    label = config.get("name") or "Bancada"
    if not isinstance(label, str) or len(label) > 40:
        raise ValueError("Nome inválido")
    key = identifier or uuid4().hex
    stamp = datetime.now(UTC).isoformat()
    record = {
        **result,
        "id": key,
        "created": stamp,
        "label": label,
        "experiment": doc,
        "inputs": inputs,
        "versions": {
            "app": version,
            "numpy": np.__version__,
            "scipy": scipy.__version__,
        },
        "convergence": None,
    }
    with database().begin() as c:
        c.execute(
            runs.insert().values(
                id=key, created=stamp, label=label, image=encode({key: record})
            )
        )
    return key


def recent() -> list:
    with database().connect() as c:
        return [
            dict(r)
            for r in c.execute(
                select(runs.c.id, runs.c.label, runs.c.created)
                .order_by(runs.c.created.desc())
                .limit(100)
            ).mappings()
        ]


class CorruptImage(Exception):
    pass


@contextmanager
def validated(image: bytes, expected: str):
    try:
        with h5py.File(io.BytesIO(image), "r") as file:
            if file.attrs.get("format") != expected:
                raise CorruptImage()
            yield file
    except (OSError, ValueError, KeyError, TypeError, RuntimeError) as exc:
        raise CorruptImage() from exc


def read(key: str) -> dict:
    with database().connect() as c:
        image = c.scalar(select(runs.c.image).where(runs.c.id == key))
    if image is None:
        raise KeyError(key)
    with validated(image, "ark-runs/1") as file:
        group = file[key]
        return {
            **json.loads(group["metadata"][()]),
            "samples": group["samples"][:].tolist(),
        }


def refine(record: dict, checkpoint=None) -> dict:
    if record["convergence"] is not None:
        return record["convergence"]
    inputs = record["inputs"].copy()
    ws = Windings(inputs.pop("coils"))
    base = np.array(record["samples"])[:, 1:4]
    positions = [base]
    for factor in [2, 4]:
        refined = inputs | {
            "steps": inputs["steps"] * factor,
            "dt": inputs["dt"] / factor,
        }
        output = solve(
            **refined,
            windings=ws,
            checkpoint=checkpoint.child(str(factor)) if checkpoint else None,
        )
        positions.append(np.array(output["samples"])[::factor, 1:4])
    differences = [
        float(np.linalg.norm(a - b, axis=1).max())
        for a, b in itertools.pairwise(positions)
    ]
    floor = 128 * np.finfo(float).eps * max(float(abs(base).max()), 1e-30) * len(base)
    order = None
    if min(differences) > floor:
        order = float(np.log2(differences[0] / differences[1]))
    expected = 4 if inputs.get("method") == "rk4" else 2
    estimate = (
        differences[1] / (2**expected - 1)
        if order is not None and abs(order - expected) <= 0.2
        else None
    )
    check = {
        "steps": [inputs["steps"] * f for f in [1, 2, 4]],
        "differences_m": differences,
        "order": order,
        "fine_error_m": estimate,
    }
    return check


def convergence(key: str, check: dict | None = None) -> dict:
    record = read(key)
    if check is None:
        check = refine(record)
    record["convergence"] = check
    with database().begin() as c:
        c.execute(
            runs.update().where(runs.c.id == key).values(image=encode({key: record}))
        )
    return check


def convergence_text(cv: dict | None) -> str:
    if not cv:
        return "Não calculada."
    first, second = cv["differences_m"]
    order = cv["order"]
    estimate = cv["fine_error_m"]
    return "\n".join(
        [
            f"- Passos nas três malhas {cv['steps']}",
            f"- Diferenças máximas de posição {first:.6g} m e {second:.6g} m",
            f"- Ordem observada {order:.6g}"
            if order is not None
            else "- Ordem indeterminada perto do limite de arredondamento.",
            f"- Erro estimado na malha fina {estimate:.6g} m"
            if estimate is not None
            else "- Sem estimativa confiável para a malha fina.",
        ]
    )


def export(records: dict, fmt: str) -> bytes:
    if fmt == "h5":
        return encode(records)
    if fmt == "csv":
        csv = io.StringIO()
        csv.write("run_id," + COLUMNS + "\n")
        for key, r in records.items():
            for row in r["samples"]:
                csv.write(key + "," + ",".join(map(str, row)) + "\n")
        return csv.getvalue().encode()
    lines = [
        "# Particle Accelerator Lab · Relatório de simulação",
        "",
        "Partícula de teste clássica em SI. Sem colisões ou plasma coletivo. Campos de bobinas são aproximações por filamentos. Comparar valores finais somente considerando a duração de cada execução.",
        "",
    ]
    for key, r in records.items():
        samples = r["samples"]
        cv = r["convergence"]
        ref = r["reference"]
        lines.extend(
            [
                f"## Execução {key}",
                r["created"],
                f"- Modelo {r['model']}",
                f"- Tempo do solver (s) {r.get('runtime_s', 'não medido')}",
                f"- Duração {samples[-1][0]:.9g} s",
                f"- Energia inicial {samples[0][7]:.12g} J",
                f"- Energia final {samples[-1][7]:.12g} J",
                f"- Resíduo máximo de trabalho e energia {r['max_residual_J']:.6g} J",
                f"- Erro máximo da posição {ref['max_position_error_m']:.6g} m"
                if ref
                else "- Sem referência exata para campo não uniforme.",
                "",
                "### Convergência",
                convergence_text(cv),
                "",
                "### Entradas e versões",
                "",
                "    "
                + json.dumps(
                    {"inputs": r["inputs"], "versions": r["versions"]},
                    ensure_ascii=False,
                ),
                "",
            ]
        )
    return "\n".join(lines).encode("utf-8")
