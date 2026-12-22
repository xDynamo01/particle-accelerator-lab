param([switch]$ReuseWeb,[string]$SigningThumbprint="",[uri]$TimestampServer)
if ($SigningThumbprint) {
    if ($SigningThumbprint -notmatch '^[a-fA-F0-9]{40}$' -or !$TimestampServer -or $TimestampServer.Scheme -ne 'https') { throw 'Informe a impressão digital e URL HTTPS de carimbo de tempo.' }
    $signTool = (Get-Command signtool.exe -ErrorAction Stop).Source
    $certificate = Get-Item -LiteralPath "Cert:/CurrentUser/My/$SigningThumbprint" -ErrorAction Stop
    if (!$certificate.HasPrivateKey) { throw 'Certificado sem chave privada.' }
}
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
& $python -m PyInstaller --noconfirm --windowed --onedir --name ARK --specpath .release --paths services/simulation-api --add-data '../apps/frontend/dist:web' --hidden-import _cffi_backend --collect-all webview --collect-data pint --copy-metadata pint --hidden-import sqlalchemy.dialects.sqlite --hidden-import uvicorn.loops.asyncio --hidden-import uvicorn.protocols.http.h11_impl --hidden-import uvicorn.lifespan.on apps/desktop/launcher.py
if ($LASTEXITCODE) { throw 'Freezing failed' }
Move-Item -LiteralPath dist/ARK/ARK.exe -Destination 'dist/ARK/Particle Accelerator Lab.exe' -Force
if ($SigningThumbprint) {
    & $signTool sign /sha1 $SigningThumbprint /fd SHA256 /tr $TimestampServer.AbsoluteUri /td SHA256 'dist/ARK/Particle Accelerator Lab.exe'
    if ($LASTEXITCODE) { throw 'Falha ao assinar.' }
    & $signTool verify /pa /all /v 'dist/ARK/Particle Accelerator Lab.exe'
    if ($LASTEXITCODE) { throw 'Assinatura inválida.' }
}
& $python apps/desktop/package_zip.py
if ($LASTEXITCODE) { throw 'ZIP failed' }