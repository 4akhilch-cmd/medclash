# One-command launch-readiness check.
# Usage: .\scripts\prelaunch_check.ps1 [--prelaunch] [--skip-tests] [--skip-web]
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$py = Join-Path $root ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) { $py = "python" }
& $py scripts/prelaunch_check.py @args
exit $LASTEXITCODE
