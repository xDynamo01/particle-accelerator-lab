param([string]$Zip="dist/ARK-1.5.0-win-x64.zip",[switch]$Accessibility)
$ErrorActionPreference="Stop"
Set-Location (Resolve-Path "$PSScriptRoot/../..")
$folder=Join-Path $PWD (".release/check-"+[Guid]::NewGuid().ToString("N"))
$env:ARK_HOME=Join-Path $folder "profile"
New-Item -ItemType Directory -Path $env:ARK_HOME | Out-Null
$expected=(Get-Content ([IO.Path]::ChangeExtension($Zip,"sha256"))).Split(" ")[0]
if ((Get-FileHash -LiteralPath $Zip).Hash -ne $expected) { throw "Checksum mismatch" }
[IO.Compression.ZipFile]::ExtractToDirectory((Resolve-Path $Zip).Path,$folder)
$port=Get-Random -Minimum 20000 -Maximum 45000
@{auto=$false;port=$port} | ConvertTo-Json | Set-Content -Encoding ascii "$env:ARK_HOME/settings.json"
$proc=Start-Process -FilePath "$folder/ARK/ARK.exe" -WorkingDirectory $folder -WindowStyle Hidden -PassThru
try {
    $url="http://127.0.0.1:$port"
    for($i=0;$i -lt 65;$i++) {
        if ($proc.HasExited) {throw "Exited early"}
        try { $result=Invoke-RestMethod "$url/api/v1/health" -TimeoutSec 2;break } catch { Start-Sleep -Milliseconds 500 }
    }
    if ($result.version -ne "1.5.0") {throw "Missing API"}
    if ($Accessibility) { node apps/desktop/accessibility.mjs $url } else { node apps/desktop/smoke.mjs $url }
    if ($LASTEXITCODE) { throw "Browser test failed" }
} finally {
    if (!$proc.HasExited) {
        $null=$proc.CloseMainWindow()
        if (!$proc.WaitForExit(3500)) { $proc.Kill(); $proc.WaitForExit() }
    }
    Get-Content "$env:ARK_HOME/ark.log" -Tail 25
}