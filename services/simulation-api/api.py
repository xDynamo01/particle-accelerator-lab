from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException
from magnetics import Windings
from pydantic import BaseModel, ConfigDict, Field
from science import catalog, density, heat_capacity, solve

app = FastAPI(title="A.R.K.", version="0.1.0")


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


class Coil(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    kind: Literal["loop", "coil"]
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


class Run(Assembly):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, strict=True)
    mass: float = Field(ge=1e-35, le=1)
    charge: float = Field(ge=-1e-10, le=1e-10)
    position: Vec
    velocity: Vec
    electric: Vec
    magnetic: Vec
    dt: float = Field(ge=1e-20, le=1)
    steps: int = Field(ge=1, le=3000)


@app.post("/api/v1/run")
def run(data: Run) -> dict:
    try:
        return solve(**data.model_dump(exclude={"coils"}), windings=data.windings())
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
