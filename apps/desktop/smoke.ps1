param([string]$Zip="dist/Particle-Accelerator-Lab-1.5.2-win-x64.zip",[switch]$Accessibility,[switch]$Native)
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
$proc=Start-Process -FilePath "$folder/Particle-Accelerator-Lab/Particle Accelerator Lab.exe" -WorkingDirectory $folder -WindowStyle Hidden -PassThru
try {
    $url="http://127.0.0.1:$port"
    for($i=0;$i -lt 65;$i++) {
        if ($proc.HasExited) {throw "Exited early"}
        try { $result=Invoke-RestMethod "$url/api/v1/health" -TimeoutSec 2;break } catch { Start-Sleep -Milliseconds 500 }
    }
    if ($result.version -ne "1.5.2") {throw "Missing API"}
    if ($Native) {
        $window = $null
        for ($attempt=0; $attempt -lt 40; $attempt++) {
            $childIds = @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$($proc.Id)" | Select-Object -ExpandProperty ProcessId)
            $window = Get-Process -Id $childIds -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -eq 'Particle Accelerator Lab' } | Select-Object -First 1
            if ($window) { break }
            Start-Sleep -Milliseconds 500
        }
        if (!$window) { throw 'Janela desktop não encontrada' }
        $ready = $false
        for ($attempt=0; $attempt -lt 60; $attempt++) {
            if (!$window -or $window.HasExited) { throw 'Processo da janela encerrou antes de carregar' }
            if ((Get-Content "$env:ARK_HOME/ark.log" -Raw -ErrorAction SilentlyContinue) -match 'Janela desktop carregada e API online') { $ready=$true; break }
            Start-Sleep -Milliseconds 500
        }
        if (!$ready) { throw 'Interface desktop não carregou e conectou à API' }
        Write-Output 'Janela desktop carregou e conectou à API'
    }
    if ($Accessibility) { node apps/desktop/accessibility.mjs $url } else { node apps/desktop/smoke.mjs $url }
    if ($LASTEXITCODE) { throw "Browser test failed" }
    if ($Native) {
        if (!$window.CloseMainWindow()) { throw "Não foi possível fechar a janela principal" }
        if (!$proc.WaitForExit(15000)) { throw "Serviço não encerrou com a janela" }
        if ($proc.ExitCode -ne 0) { throw "Aplicativo encerrou com erro" }
        Write-Output "Fechamento automático OK"
    }
} finally {
    if (!$proc.HasExited) {
        $null=$proc.CloseMainWindow()
        if (!$proc.WaitForExit(3500)) { $proc.Kill(); $proc.WaitForExit() }
    }
    Get-Content "$env:ARK_HOME/ark.log" -Tail 25
}