import json
import os
import re
from pathlib import Path

import archive
from sqlalchemy import Column, String, Table, Text, literal_column, select

table = Table(
    "job_log",
    archive.metadata,
    Column("id", String, primary_key=True),
    Column("job", Text),
    Column("inputs", Text),
)


class Snapshot:
    def __init__(self, key: str):
        if not re.fullmatch("[a-f0-9]{32}", key):
            raise ValueError("Identificador inválido")
        folder = (
            Path(os.getenv("ARK_DB", "experiments/runs.sqlite3"))
            .resolve()
            .with_suffix(".checkpoints")
        )
        folder.mkdir(parents=True, exist_ok=True)
        self.path = folder / (key + ".json")

    def child(self, name):
        c = Snapshot(self.path.stem)
        c.path = self.path.with_suffix("." + name + ".json")
        return c

    def load(self):
        return json.loads(self.path.read_text()) if self.path.exists() else []

    def save(self, values):
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(values, allow_nan=False))
        tmp.replace(self.path)

    def clear(self):
        for c in [
            self,
            self.child("2"),
            self.child("4"),
            self.child("a"),
            self.child("b"),
        ]:
            c.path.unlink(missing_ok=True)
            c.path.with_suffix(".tmp").unlink(missing_ok=True)


def write(job: dict, data=None):
    with archive.database().begin() as conn:
        if data is not None:
            conn.execute(
                table.insert().values(
                    id=job["id"],
                    job=json.dumps(job),
                    inputs=data.model_dump_json(exclude_unset=True),
                )
            )
        else:
            conn.execute(
                table.update()
                .where(table.c.id == job["id"])
                .values(
                    job=json.dumps(job),
                    inputs=None
                    if job["state"] in ("failed", "cancelled", "done")
                    else table.c.inputs,
                )
            )


def records():
    with archive.database().connect() as conn:
        recent = select(table.c.id).order_by(literal_column("rowid").desc()).limit(100)
        return [
            (json.loads(j), i)
            for j, i in conn.execute(
                select(table.c.job, table.c.inputs)
                .where(table.c.inputs.is_not(None) | table.c.id.in_(recent))
                .order_by(literal_column("rowid").desc())
            )
        ][::-1]
