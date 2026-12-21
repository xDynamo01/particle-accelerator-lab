"""Separate local archive for studies with different axes and sample schemas."""

import io
import itertools
import json
from datetime import UTC, datetime
from uuid import uuid4

import archive
import ensemble
import h5py  # type: ignore[import-untyped]
import numpy as np
import plasma
import scipy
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
        for name in ["samples", "density", "phase", "field"]:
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
    with h5py.File(io.BytesIO(image), "r") as file:
        return {
            **json.loads(file["metadata"][()]),
            **{k: file[k][:].tolist() for k in file if k != "metadata"},
        }


def save(mode: str, data: BaseModel, result: dict) -> dict:
    identifier = uuid4().hex
    stamp = datetime.now(UTC).isoformat()
    record = {
        **result,
        "id": identifier,
        "created": stamp,
        "mode": mode,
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


@router.get("/{key}/export/{fmt}")
def export(key: str, fmt: str) -> Response:
    image = image_for(key)
    if fmt == "h5":
        content = image
        mime = "application/x-hdf5"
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
