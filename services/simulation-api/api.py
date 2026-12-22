import time
from contextlib import asynccontextmanager
from typing import Annotated, Literal

import archive
import coupled
import grid
import jobs
import monitor
import projects
import studies
from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse, Response
from magnetics import Windings
from paths import trace
from pydantic import BaseModel, ConfigDict, Field, model_validator
from science import catalog, density, heat_capacity, solve


@asynccontextmanager
async def lifespan(app):
    jobs.restore()
    yield
    jobs.stop()


app = FastAPI(title="Particle Accelerator Lab", version="1.5.2", lifespan=lifespan)
app.include_router(jobs.router)
app.include_router(grid.router)
app.include_router(projects.router)
app.include_router(studies.router)


@app.exception_handler(archive.CorruptImage)
async def corrupt_file(request, exc):
    return JSONResponse(
        status_code=409,
        content={"detail": "Registro HDF5 ilegível. Restaure uma cópia de segurança."},
    )


@app.get("/api/v1/gpu")
def gpu_snapshot() -> list:
    return monitor.gpu()


@app.get("/api/v1/capacity")
def material_capacity(name: str, temperature_K: float) -> dict:
    try:
        return coupled.capacity(name, temperature_K)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.post("/api/v1/network")
def network(data: coupled.Network) -> dict:
    try:
        return studies.save("network", data, coupled.simulate(data))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


class Health(BaseModel):
    status: str = "ok"
    schema_version: int = 1
    version: str = app.version


@app.get("/api/v1/health")
def health() -> Health:
    return Health()


@app.get("/api/v1/catalog")
def library() -> dict:
    return catalog()


@app.get("/api/v1/copper")
def copper(temperature_K: float) -> dict:
    try:
        return {"cp_J_kgK": heat_capacity(temperature_K)}
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


class Density(BaseModel):
    value: float = Field(gt=0, le=1e12)
    unit: Literal["kg/m^3", "g/cm^3"]


@app.post("/api/v1/density")
def convert(data: Density) -> float:
    return density(data.value, data.unit)


Number = Annotated[float, Field(ge=-1e12, le=1e12)]
Vec = Annotated[list[Number], Field(min_length=3, max_length=3)]


class Shape(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    major: float = Field(ge=0.5, le=3)
    minor: float = Field(ge=0.08, le=1)
    turns: int = Field(ge=3, le=20)
    arc: float = Field(ge=15, le=360)


class Coil(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    kind: Literal["loop", "coil", "helix"]
    shape: Shape | None = None

    @model_validator(mode="after")
    def validate_shape(self):
        if self.kind == "helix":
            if (
                not self.shape
                or self.shape.minor > 0.65 * self.shape.major
                or self.shape.arc != 360
            ):
                raise ValueError("Hélice inválida")
        elif self.shape is not None:
            raise ValueError("Geometria incompatível")
        return self

    p: Vec
    a: Vec
    current: float = Field(ge=-1e6, le=1e6)


class Assembly(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    coils: list[Coil] = Field(default_factory=list, max_length=24)

    def windings(self) -> Windings:
        return Windings([c.model_dump() for c in self.coils])


class Survey(Assembly):
    probe: Vec


@app.post("/api/v1/field")
def measure(data: Survey) -> dict:
    try:
        return data.windings().survey(data.probe)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


class Trace(Survey):
    step: float = Field(ge=0.001, le=0.02)
    steps: int = Field(ge=1, le=600)


@app.post("/api/v1/trace")
def field_line(data: Trace) -> dict:
    try:
        return trace(data.windings().at, data.probe, data.step, data.steps)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


class Run(Assembly):
    method: Literal["boris", "rk4"] = "boris"
    experiment: str | None = Field(default=None, max_length=250000)
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    mass: float = Field(ge=1e-35, le=1)
    charge: float = Field(ge=-1e-10, le=1e-10)
    position: Vec
    velocity: Vec
    electric: Vec
    magnetic: Vec
    dt: float = Field(ge=1e-20, le=1)
    steps: int = Field(ge=1, le=3000)


jobs.models["run"] = Run


@app.post("/api/v1/run")
def run(data: Run) -> dict:
    try:
        inputs = data.model_dump(exclude={"experiment"})
        if "method" not in data.model_fields_set:
            inputs.pop("method")
        start = time.perf_counter()
        result = solve(
            **data.model_dump(exclude={"coils", "experiment"}), windings=data.windings()
        )
        result["runtime_s"] = time.perf_counter() - start
        if data.experiment is not None:
            result["id"] = archive.save(inputs, data.experiment, result, app.version)
        return result
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.get("/api/v1/runs")
def history() -> list:
    return archive.recent()


@app.get("/api/v1/runs/{key}")
def get_run(key: str) -> dict:
    try:
        return archive.read(key)
    except KeyError as exc:
        raise HTTPException(404, "Execução inexistente") from exc


@app.post("/api/v1/runs/{key}/convergence")
def converge(key: str) -> dict:
    try:
        return archive.convergence(key)
    except KeyError as exc:
        raise HTTPException(404, "Execução inexistente") from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.get("/api/v1/runs/{key}/export/{fmt}")
def download(
    key: str, fmt: Literal["csv", "h5", "md"], other: str | None = None
) -> Response:
    records = {key: get_run(key)}
    if other:
        records[other] = get_run(other)
    mime = {"csv": "text/csv", "h5": "application/x-hdf5", "md": "text/markdown"}
    name = "ark-" + records[key]["id"][:10] + "." + fmt
    return Response(
        archive.export(records, fmt),
        media_type=mime[fmt],
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
