"""Package only the frozen tree, documentation and dependency notices."""

import hashlib
import importlib.metadata as md
import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

dist = Path("dist/ARK")
version = json.loads(Path("package.json").read_text())["version"]
output = dist.parent / f"Particle-Accelerator-Lab-{version}-win-x64.zip"
licenses = []
for pkg in md.distributions():
    licenses.append(f"{pkg.name} {pkg.version}")
    for entry in pkg.files or ():
        if "license" in entry.name.lower() and ".dist-info" in str(entry):
            licenses.append(
                Path(entry.locate()).read_text(encoding="utf8", errors="replace")
            )
for key, info in json.loads(Path("package-lock.json").read_text())["packages"].items():
    if not key or info.get("dev"):
        continue
    licenses.append(f"{key} {info['version']} {info.get('license', '')}")
    for entry in Path(key).glob("LICENSE*"):
        if entry.is_file():
            licenses.append(entry.read_text(encoding="utf8", errors="replace"))
for entry in Path(sys.base_prefix).glob("LICENSE*"):
    if entry.is_file():
        licenses.append(entry.read_text(encoding="utf8", errors="replace"))
(dist / "LICENSES.txt").write_text("\n".join(licenses), encoding="utf8")
with ZipFile(output, "w") as z:

    def put(path, name):
        info = ZipInfo("Particle-Accelerator-Lab/" + name, (2026, 1, 1, 0, 0, 0))
        z.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=5)

    for p in sorted(dist.rglob("*")):
        if p.is_file():
            put(p, p.relative_to(dist).as_posix())
    for p in sorted(Path("docs").rglob("*.md")):
        put(p, p.as_posix())
    for p in sorted(Path("docs/images").glob("*.png")):
        put(p, p.as_posix())
    put(Path("README.md"), "README.md")
    put(Path("apps/desktop/LEIA-ME.txt"), "LEIA-ME.txt")
digest = hashlib.sha256(output.read_bytes()).hexdigest()
output.with_suffix(".sha256").write_text(f"{digest}  {output.name}\n", encoding="ascii")
print(output, output.stat().st_size, digest)
