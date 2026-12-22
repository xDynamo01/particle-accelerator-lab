"""Two independently executed partitions, followed by a trusted local recomputation."""

import argparse
import os
import sys
from pathlib import Path

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1] / "services" / "simulation-api")
)
from grid import Fragment, Plan, merge, simulate


def plan(i, parts=2):
    return Plan(
        mode="composite",
        axis="contact",
        start=0.0,
        stop=0.001,
        points=6,
        budget=6,
        part=i,
        parts=parts,
        base={"mask": "ABC." * 128},
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["1", "2", "verify"])
    args = parser.parse_args()
    if args.action != "verify":
        d = plan(int(args.action))
        print(Fragment(inputs=d, samples=simulate(d)["samples"]).model_dump_json())
        return
    fragments = [
        Fragment.model_validate_json(os.environ[f"ARK_PART_{i}"]) for i in (1, 2)
    ]
    if any(f.inputs != plan(i) for i, f in enumerate(fragments, 1)):
        raise ValueError("Unexpected partition inputs.")
    actual = merge(fragments)
    reference = simulate(plan(1, 1))["samples"]
    for row, target in zip(actual, reference, strict=True):
        if (
            row[:2] != target[:2]
            or row[4:] != target[4:]
            or abs(row[2] - target[2]) > 1e-8
            or abs(row[3] - target[3]) > 1e-7
        ):
            raise ValueError("Distributed and serial results differ.")
    print("Verified six cases across two partitions.")


if __name__ == "__main__":
    main()
