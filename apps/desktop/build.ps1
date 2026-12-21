param([switch]$ReuseWeb)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path "$PSScriptRoot/../..")
if (!$ReuseWeb) {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'npm ci failed' }
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'web build failed' }
}
$env:UV_PROJECT_ENVIRONMENT = '.venv-release'
uv sync --locked --no-dev --group release --python 3.11.14
if ($LASTEXITCODE) { throw 'uv sync failed' }
$python = '.venv-release/Scripts/python.exe'
& $python -m PyInstaller --noconfirm --windowed --onedir --name ARK --specpath .release --paths services/simulation-api --add-data '../apps/frontend/dist:web' --collect-data pint --copy-metadata pint --hidden-import sqlalchemy.dialects.sqlite --hidden-import uvicorn.loops.asyncio --hidden-import uvicorn.protocols.http.h11_impl --hidden-import uvicorn.lifespan.on apps/desktop/launcher.py
if ($LASTEXITCODE) { throw 'Freezing failed' }
& $python apps/desktop/package_zip.py
if ($LASTEXITCODE) { throw 'ZIP failed' }