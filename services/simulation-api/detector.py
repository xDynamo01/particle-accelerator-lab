"""Uniform Ex and Bz, analytic flight and first event on an axis-aligned box."""

import itertools

import numpy as np


def flight(x, v, acc, omega, t):
    a = omega * t
    s = np.sinc(a / np.pi)
    c = 0.5 * np.sinc(a / (2 * np.pi)) ** 2
    # (a-sin(a))/a^2 evaluated at |a| <= .05
    b = a * (1 / 6 - a * a * (1 / 120 - a * a * (1 / 5040 - a * a / 362880)))
    u, w = v[:, 0], v[:, 1]
    pos = x.copy()
    pos[:, 0] += t * (s * u + a * c * w + acc * t * c)
    pos[:, 1] += t * (s * w - a * c * u - acc * t * b)
    pos[:, 2] += t * v[:, 2]
    vel = v.copy()
    vel[:, 0] = u * np.cos(a) + w * np.sin(a) + acc * t * s
    vel[:, 1] = w * np.cos(a) - u * np.sin(a) - acc * t * a * c
    return pos, vel


def advance(x, v, alive, acc, omega, dt, half, exits, events, start):
    ids = np.flatnonzero(alive)
    old = x[ids]
    vel = v[ids]
    new, speed = flight(old, vel, acc, omega, dt)
    x[ids], v[ids] = new, speed
    if np.max(np.linalg.norm(vel, axis=1)) + abs(acc) * dt >= 2997924.58:
        raise ValueError("Passo fora da faixa de velocidade clássica.")
    first = np.full(len(ids), np.inf)
    faces = np.zeros(len(ids), dtype=int)
    for axis in range(3):
        # Bound the deviation from the chord by max |acceleration| dt²/8.
        bound = (
            0.0
            if axis == 2
            else (abs(acc) + abs(omega) * (np.linalg.norm(vel, axis=1) + abs(acc) * dt))
            * dt**2
            / 8
        )
        candidates = np.flatnonzero(
            np.maximum(abs(old[:, axis]), abs(new[:, axis])) + bound >= half
        )
        if not len(candidates):
            continue
        a = old[candidates]
        b = vel[candidates]
        # Split at all stationary points. With z=tan(omega*t/2)/omega,
        # the numerator of the normal velocity is a quadratic.
        end = np.full(len(a), dt)
        cuts = [np.zeros_like(end), end]
        if axis != 2:
            u, w = b[:, 0], b[:, 1]
            A, B, C = (
                (-(omega**2) * u, 2 * (omega * w + acc), u)
                if axis == 0
                else (-(omega**2) * w - 2 * acc * omega, -2 * omega * u, w)
            )
            disc = B * B - 4 * A * C
            q = -0.5 * (B + np.copysign(np.sqrt(np.maximum(0.0, disc)), B))
            for num, den in ((q, A), (C, q)):
                root = np.divide(
                    num, den, out=np.zeros_like(end), where=(disc >= 0) & (den != 0)
                )
                time = 2 * np.arctan(omega * root) / omega if omega else 2 * root
                cuts.append(np.clip(time, 0, dt))
        stop = np.sort(np.array(cuts), axis=0)
        for lo, hi in itertools.pairwise(stop):
            target = flight(a, b, acc, omega, hi)[0][:, axis]
            hit = (abs(target) >= half) & (lo < hi) & (lo < first[candidates])
            if not hit.any():
                continue
            local = candidates[hit]
            sign = np.sign(target[hit])
            low, high = lo[hit], hi[hit]
            for _ in range(44):
                mid = (low + high) / 2
                passed = (
                    sign * flight(a[hit], b[hit], acc, omega, mid)[0][:, axis] >= half
                )
                low = np.where(passed, low, mid)
                high = np.where(passed, mid, high)
            earlier = high < first[local]
            first[local[earlier]] = high[earlier]
            faces[local[earlier]] = axis * 2 + (sign[earlier] > 0)
    crossed = np.flatnonzero(np.isfinite(first))
    alive[ids[crossed]] = False
    exits += np.bincount(faces[crossed], minlength=6)
    chosen = crossed[np.argsort(first[crossed], kind="stable")[: 128 - len(events)]]
    if len(chosen):
        pts = flight(old[chosen], vel[chosen], acc, omega, first[chosen])[0]
        for j, p in zip(chosen, pts, strict=True):
            events.append([float(start + first[j]), int(faces[j]), *p.tolist()])
