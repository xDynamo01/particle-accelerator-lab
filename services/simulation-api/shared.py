"""Opt-in shared-folder coordination. Only a locally chosen JSON plan is executed."""

import hashlib
import hmac
import json
import os
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from grid import Fragment, Plan, merge


@contextmanager
def claim(path):
    # Byte-range locks are released on process exit. File presence is not ownership.
    with path.open("a+b") as f:
        f.seek(0)
        try:
            if os.name == "nt":
                import msvcrt

                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except PermissionError:
            yield False
        except BlockingIOError:
            yield False
        else:
            yield True


def read(path):
    with path.open("rb") as stream:
        data = stream.read(2000001)
    if len(data) > 2000000:
        raise ValueError("Arquivo excede 2 MB.")
    return data


def tag(data, key):
    body = json.dumps(
        data, sort_keys=True, allow_nan=False, separators=(",", ":")
    ).encode()
    return hmac.new(key, body, "sha256").hexdigest()


def verified(path, key):
    raw = json.loads(read(path))
    if not isinstance(raw, dict):
        raise ValueError("Parte inválida.")  # noqa: TRY004 - malformed file content
    mac = raw.pop("hmac_sha256", None)
    if key is not None:
        if (
            not isinstance(mac, str)
            or not mac.isascii()
            or not hmac.compare_digest(mac, tag(raw, key))
        ):
            raise ValueError("Senha incorreta ou resultado alterado.")
    elif mac is not None:
        raise ValueError("Resultado de grupo em pasta aberta.")
    return Fragment.model_validate(raw)


def publish(target, result, key):
    tmp = target.with_suffix("." + uuid4().hex + ".tmp")
    with tmp.open("xb") as stream:
        data = result.model_dump(mode="json")
        if key is not None:
            data["hmac_sha256"] = tag(data, key)
        stream.write(json.dumps(data, allow_nan=False).encode())
    tmp.replace(target)


def participate(path: Path, execute, password=""):
    plan = Plan.model_validate_json(read(path))
    signature = hashlib.sha256(
        plan.model_dump_json(exclude={"part"}).encode()
    ).hexdigest()[:20]
    key = None
    if password:
        if len(password) < 12:
            raise ValueError("Use uma senha de grupo com pelo menos 12 caracteres.")
        key = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), ("ARK-1.5.0-" + signature).encode(), 600000
        )
    folder = path.parent / ("ARK-1.5.0-" + ("grupo-" if key else "") + signature)
    folder.mkdir(exist_ok=True)
    if folder.resolve().parent != path.parent.resolve():
        raise ValueError("Pasta de resultados redirecionada.")
    for i in range(1, plan.parts + 1):
        target = folder / f"parte-{i}.json"
        if target.exists():
            continue
        with claim(folder / f"{i}.lock") as owned:
            if owned and not target.exists():
                p = plan.model_copy(update={"part": i})
                publish(target, Fragment(inputs=p, samples=execute(p)), key)
    paths = [folder / f"parte-{i}.json" for i in range(1, plan.parts + 1)]
    if not all(p.exists() for p in paths):
        return None
    results = [verified(p, key) for p in paths]
    if results[0].inputs.model_dump(exclude={"part"}) != plan.model_dump(
        exclude={"part"}
    ):
        raise ValueError("Plano incompatível.")
    summary = Fragment(
        inputs=plan.model_copy(update={"part": 1, "parts": 1}), samples=merge(results)
    )
    final = folder / "global.json"
    with claim(folder / "final.lock") as owned:
        if owned and not final.exists():
            publish(final, summary, key)
    if not final.exists():
        return None
    if verified(final, key) != summary:
        raise ValueError("Resultado global incompatível com as partes.")
    return final
