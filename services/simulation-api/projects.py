"""Portable experiment collections and bounded numeric HDF5 import."""

import io
import json
import re
from datetime import UTC, datetime
from typing import Literal
from uuid import uuid4

import archive
import h5py  # type: ignore[import-untyped]
import numpy as np
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import Column, String, Table, Text, select

router = APIRouter(prefix="/api/v1/projects")
table = Table(
    "projects",
    archive.metadata,
    Column("id", String, primary_key=True),
    Column("name", String),
    Column("modified", String),
    Column("document", Text),
)


LAYERS = {
    "thermal": 4,
    "magnetic": 4,
    "potential": 4,
    "phase": 3,
    "density": 3,
    "field": 2,
    "ac": 2,
}


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    name: str = Field(min_length=1, max_length=100, pattern=r"\S")
    mode: Literal[
        "studio",
        "energy",
        "plasma",
        "ensemble",
        "sweep",
        "concept",
        "network",
        "series",
        "pic",
        "ac",
        "em",
        "mesh",
        "motor",
        "box",
        "empic",
        "composite",
        "relay",
        "transient",
        "pair",
        "csda",
    ]
    payload: dict

    @model_validator(mode="after")
    def validate_payload(self):
        d = self.payload
        if self.mode == "studio" and (
            d.get("schema") != 1 or not isinstance(d.get("parts"), list)
        ):
            raise ValueError("Montagem incompatível")
        if self.mode == "series":
            cols = d.get("columns")
            if (
                not isinstance(cols, list)
                or not 2 <= len(cols) <= 110
                or not all(
                    isinstance(x, str) and re.fullmatch("[a-zA-Z0-9_]+", x)
                    for x in cols
                )
            ):
                raise ValueError("Colunas inválidas")
            volumes = d.get("volumes", {})
            if (
                not isinstance(volumes, dict)
                or not volumes.keys() <= LAYERS.keys()
                or sum(
                    k in volumes
                    for k in (
                        "density",
                        "potential",
                        "phase",
                        "ac",
                        "thermal",
                        "magnetic",
                    )
                )
                > 1
            ):
                raise ValueError("Camadas desconhecidas")
            for key, raw in volumes.items():
                a = np.asarray(raw)
                if (
                    (key == "ac" and a.shape[-1:] != (4,))
                    or a.ndim != LAYERS[key]
                    or min(a.shape) < 1
                    or max(a.shape) > 512
                    or a.size > 500000
                    or a.dtype.kind not in "ifu"
                    or not np.isfinite(a).all()
                ):
                    raise ValueError("Volume incompatível")
            values = np.asarray(d.get("samples"))
            if (
                values.ndim != 2
                or not 1 <= len(values) <= 20000
                or values.shape[1] != len(cols)
                or values.dtype.kind not in "iuf"
                or not np.isfinite(values).all()
            ):
                raise ValueError("Série inválida")
        if self.mode not in ("studio", "series"):
            import jobs

            jobs.models[self.mode].model_validate(d)
        return self


class Project(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: Literal[2] = 2
    name: str = Field(min_length=1, max_length=80, pattern=r"\S")
    entries: list[Entry] = Field(default_factory=list, max_length=100)

    @model_validator(mode="before")
    @classmethod
    def migrate(cls, data):
        if (
            isinstance(data, dict)
            and data.get("version") == 1
            and isinstance(data.get("experiments"), list)
        ):
            return {
                "version": 2,
                "name": data.get("name"),
                "entries": [
                    {"mode": "studio", "name": f"Experimento {i + 1}", "payload": d}
                    for i, d in enumerate(data["experiments"])
                ],
            }
        return data


@router.get("")
def projects() -> list:
    with archive.database().connect() as conn:
        return [
            dict(r)
            for r in conn.execute(
                select(table.c.id, table.c.name, table.c.modified).order_by(
                    table.c.modified.desc()
                )
            ).mappings()
        ]


@router.get("/{key}")
def read(key: str) -> dict:
    with archive.database().connect() as conn:
        document = conn.scalar(select(table.c.document).where(table.c.id == key))
    if not document:
        raise HTTPException(404, "Projeto não encontrado.")
    return json.loads(document)


@router.post("")
def save(project: Project, key: str = "", revision: str = "") -> dict:
    doc = project.model_dump_json()
    if len(doc.encode()) > 16000000:
        raise HTTPException(413, "Projeto excede 16 MB.")
    stamp = datetime.now(UTC).isoformat()
    values = {"name": project.name, "modified": stamp, "document": doc}
    with archive.database().begin() as conn:
        if key:
            query = (
                table.update()
                .where(table.c.id == key, table.c.modified == revision)
                .values(**values)
            )
            if not conn.execute(query).rowcount:
                raise HTTPException(
                    409, "Projeto alterado em outra aba. Reabra antes de editar."
                )
        else:
            key = uuid4().hex
            conn.execute(table.insert().values(id=key, **values))
    return {"id": key, "name": project.name, "modified": stamp}


def decode(data: bytes) -> list:
    def child(group, key, kind):
        if not isinstance(group.get(key, getlink=True), h5py.HardLink):
            raise TypeError
        value = group[key]
        if not isinstance(value, kind):
            raise TypeError
        return value

    def numeric(g, name, rank):
        d = child(g, name, h5py.Dataset)
        if (
            d.ndim != rank
            or not 0 < d.size <= 500000
            or d.dtype.str != "<f8"
            or d.is_virtual
            or d.external
            or d.compression != "gzip"
            or not d.fletcher32
        ):
            raise ValueError
        if d.chunks and int(np.prod(d.chunks)) > 500000:
            raise ValueError
        props = d.id.get_create_plist()
        if any(
            props.get_filter(i)[0] not in (1, 3) for i in range(props.get_nfilters())
        ):
            raise ValueError
        return d

    entries = []
    with h5py.File(io.BytesIO(data), "r") as f:
        fmt = f.attrs.get("format")
        if fmt == "ark-runs/1" and 1 <= len(f) <= 2:
            groups = [child(f, key, h5py.Group) for key in f]
        elif fmt == "ark-study/1":
            groups = [f]
        else:
            raise ValueError
        for g in groups:
            d = numeric(g, "samples", 2)
            volumes = {
                k: numeric(g, k, rank)[:].tolist()
                for k, rank in LAYERS.items()
                if fmt == "ark-study/1" and k in g
            }
            entries.append(
                Entry(
                    mode="series",
                    name="HDF5 · " + (g.name.strip("/") or "estudo"),
                    payload={
                        "columns": d.attrs["columns"].split(","),
                        "samples": d[:].tolist(),
                        "volumes": volumes,
                    },
                ).model_dump()
            )
            if "metadata" not in g:
                continue
            meta = child(g, "metadata", h5py.Dataset)
            if (
                meta.shape != ()
                or meta.external
                or meta.is_virtual
                or meta.id.get_create_plist().get_nfilters()
                or h5py.check_string_dtype(meta.dtype) is None
            ):
                raise ValueError
            data = json.loads(meta[()])
            if not isinstance(data, dict):
                raise TypeError
            json.dumps(data, allow_nan=False)
            entries[-1]["payload"]["metadata"] = data
            entries[-1]["payload"]["format"] = fmt
            if (
                fmt == "ark-runs/1"
                and isinstance(data.get("experiment"), dict)
                and data["experiment"].get("schema") == 1
            ):
                entries.append(
                    Entry(
                        name="Montagem HDF5", mode="studio", payload=data["experiment"]
                    ).model_dump()
                )
            elif data.get("mode") in (
                "ac",
                "em",
                "mesh",
                "motor",
                "box",
                "empic",
                "composite",
                "relay",
                "transient",
                "pair",
                "csda",
                "pic",
                "plasma",
                "ensemble",
                "energy",
                "network",
                "sweep",
                "concept",
            ):
                entries.append(
                    Entry(
                        name="Entradas HDF5", mode=data["mode"], payload=data["inputs"]
                    ).model_dump()
                )
    return entries


@router.post("/import/h5")
async def upload(request: Request) -> list:
    buf = bytearray()
    async for chunk in request.stream():
        if len(buf) + len(chunk) > 32000000:
            raise HTTPException(413, "Máximo 32 MB.")
        buf.extend(chunk)
    try:
        return decode(bytes(buf))
    except (
        KeyError,
        OSError,
        ValueError,
        TypeError,
        RuntimeError,
        AttributeError,
        OverflowError,
        RecursionError,
    ) as exc:
        raise HTTPException(422, "HDF5 inválido ou incompatível.") from exc
