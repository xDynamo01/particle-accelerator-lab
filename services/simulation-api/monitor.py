"""Explicit Windows GPU snapshot, aggregate for the host."""

import json
import os
import subprocess
from pathlib import Path
from threading import Lock

_busy = Lock()
_query = r"""
$ErrorActionPreference='Stop'
$memory=Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory
$engines=Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine
$rows=foreach($a in $memory){
  $groups=$engines | Where-Object {$_.Name.Contains($a.Name+'_eng_')} | Group-Object -Property { $_.Name -replace '^pid_\d+_','' }
  $peak=$groups | ForEach-Object {($_.Group | Measure-Object -Property UtilizationPercentage -Sum).Sum} | Measure-Object -Maximum
  [PSCustomObject]@{adapter=$a.Name;dedicated=[Math]::Round($a.DedicatedUsage/1MB,1);shared=[Math]::Round($a.SharedUsage/1MB,1);peak=$peak.Maximum}
}
ConvertTo-Json -InputObject @($rows) -Compress
"""


def gpu() -> list:
    if os.name != "nt" or not _busy.acquire(blocking=False):
        return []
    try:
        exe = (
            Path(os.environ["SystemRoot"])
            / "System32"
            / "WindowsPowerShell"
            / "v1.0"
            / "powershell.exe"
        )
        result = subprocess.run(
            [str(exe), "-NoProfile", "-NonInteractive", "-Command", _query],
            creationflags=0x08000000,
            timeout=10,
            capture_output=True,
            check=True,
        )
        return json.loads(result.stdout)
    except (subprocess.SubprocessError, OSError, ValueError):
        return []
    finally:
        _busy.release()
