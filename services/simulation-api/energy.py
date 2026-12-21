"""Analytical single thermal node and bounded storage dispatch in SI."""

import math

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Energy(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    duration: float = Field(ge=0.01, le=1e6)
    power: float = Field(ge=0, le=1e6)
    efficiency: float = Field(ge=0, le=1)
    pump: float = Field(ge=0, le=1e6)
    mass: float = Field(ge=0.01, le=1e5)
    cp: float = Field(ge=1, le=1e5)
    initial: float = Field(gt=0, le=5000)
    ambient: float = Field(gt=0, le=5000)
    conductance: float = Field(ge=0, le=1e6)
    capacity: float = Field(ge=0, le=1e12)
    stored: float = Field(ge=0, le=1e12)
    charger: float = Field(ge=0, le=1e6)
    switch: float = Field(ge=0, le=1e6)
    eta_in: float = Field(ge=0.01, le=1)
    eta_out: float = Field(ge=0.01, le=1)
    limit_K: float = Field(gt=0, le=5000)
    limit_W: float = Field(gt=0, le=1e7)

    @model_validator(mode="after")
    def validate_limits(self):
        if self.switch > self.duration:
            raise ValueError("A transição deve ocorrer dentro da duração.")
        if self.stored > self.capacity:
            raise ValueError("Energia inicial acima da capacidade.")
        return self


def simulate(d: Energy) -> dict:
    heat_capacity = d.mass * d.cp
    heat = d.power * (1 - d.efficiency)
    demand = d.power + d.pump
    useful = d.power * d.efficiency
    g = d.conductance
    start_rate = (heat - g * (d.initial - d.ambient)) / heat_capacity
    tau = heat_capacity / g if g else None
    if tau is not None and not math.isfinite(tau):
        raise ValueError("Condutância abaixo da precisão numérica.")

    def temperature_change(t: float) -> float:
        if tau is None:
            return start_rate * t
        return start_rate * (tau * -math.expm1(-t / tau))

    # Split on exact events so the state of charge never overshoots.
    full = (d.capacity - d.stored) / (d.eta_in * d.charger) if d.charger else None
    charging = min(d.switch, full) if full is not None else 0.0
    at_switch = min(d.capacity, d.stored + charging * d.charger * d.eta_in)
    empty = d.switch + at_switch * d.eta_out / demand if demand else None
    end_discharge = min(d.duration, empty) if empty is not None else d.switch
    peak_temperature = d.initial + max(0.0, temperature_change(d.duration))
    crossing = None
    if d.initial >= d.limit_K:
        crossing = 0.0
    elif peak_temperature >= d.limit_K and start_rate > 0:
        rise = (d.limit_K - d.initial) / start_rate
        if tau is None:
            crossing = rise
        elif heat > g * (d.limit_K - d.ambient) and rise / tau < 1:
            crossing = -tau * math.log1p(-rise / tau)
    times = np.unique(
        np.r_[np.linspace(0, d.duration, 301), charging, d.switch, end_discharge]
    )
    samples: list[list[float]] = []
    for t in times:
        charged = d.charger * min(t, charging)
        supplied = min(
            at_switch * d.eta_out, demand * max(0.0, min(t, end_discharge) - d.switch)
        )
        storage = min(
            d.capacity, max(0.0, d.stored + charged * d.eta_in - supplied / d.eta_out)
        )
        grid = max(0.0, demand * t + charged - supplied)
        loss = charged * (1 - d.eta_in) + supplied * (1 / d.eta_out - 1)
        delta = temperature_change(t)
        internal = heat_capacity * delta
        # Integrated Newton cooling. Stable limit for G -> 0.
        if tau is None:
            removed = 0.0
        else:
            u = t / tau
            average = (
                1 + math.expm1(-u) / u if u > 1e-4 else u * (0.5 - u / 6 + u * u / 24)
            )
            removed = heat * t * average + heat_capacity * (d.initial - d.ambient) * (
                -math.expm1(-u)
            )
        residual = (
            grid
            + (d.stored - storage)
            - (useful * t + d.pump * t + loss + internal + removed)
        )
        draw = (d.charger if t < charging else 0.0) + (
            0.0 if d.switch <= t < end_discharge else demand
        )
        if t == d.duration:
            draw = samples[-1][3]
        samples.append(
            [
                float(t),
                d.initial + delta,
                storage,
                draw,
                g * (d.initial - d.ambient + delta),
                grid,
                useful * t,
                d.pump * t,
                loss,
                internal,
                removed,
                residual,
            ]
        )
    values = np.array(samples)
    peak_draw = float(values[:, 3].max())
    return {
        "model": "thermal-bus/1",
        "columns": [
            "t_s",
            "temperature_K",
            "storage_J",
            "grid_W",
            "cooling_W",
            "grid_J",
            "useful_J",
            "pump_J",
            "storage_loss_J",
            "internal_change_J",
            "removed_J",
            "residual_J",
        ],
        "samples": values.tolist(),
        "peak_temperature": peak_temperature,
        "peak_draw": peak_draw,
        "tau": tau,
        "crossing": crossing,
        "over_power": peak_draw > d.limit_W,
        "max_residual": float(np.max(abs(values[:, -1]))),
        "charged_J": float(charged),
        "delivered_J": float(supplied),
        "avg_grid_W": float(grid / d.duration),
    }
