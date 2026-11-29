<#
.SYNOPSIS
    Starts both the AI Kamishibai FastAPI backend and Next.js frontend with one command.
.DESCRIPTION
    Usage: .\start.ps1 [-NoReload] [-OpenBrowser]
#>
param(
    [switch]$NoReload,
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host ""
Write-Host "==================================================" -ForegroundColor DarkYellow
Write-Host "   AI Kamishibai - Starting Backend & Frontend    " -ForegroundColor Yellow
Write-Host "==================================================" -ForegroundColor DarkYellow

# Resolve Python interpreter (prefer local venv if present)
$PythonExe = $null
$VenvCandidates = @(
    (Join-Path $BackendDir ".venv\Scripts\python.exe"),
    (Join-Path $BackendDir "venv\Scripts\python.exe"),
    (Join-Path $RootDir ".venv\Scripts\python.exe"),
    (Join-Path $RootDir "venv\Scripts\python.exe")
)
foreach ($candidate in $VenvCandidates) {
    if (Test-Path $candidate) {
        $PythonExe = $candidate
        break
    }
}
if (-not $PythonExe) {
    $cmd = Get-Command python -ErrorAction SilentlyContinue
    if ($cmd) { $PythonExe = $cmd.Source }
}
if (-not $PythonExe) {
    Write-Error "Python was not found in PATH or a virtual environment. Please install Python 3.10+."
    exit 1
}

# Resolve npm
$NpmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $NpmCmd) {
    $NpmCmd = Get-Command npm -ErrorAction SilentlyContinue
}
if (-not $NpmCmd) {
    Write-Error "npm was not found in PATH. Please install Node.js 18+."
    exit 1
}

# Install frontend dependencies if missing
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[Frontend] Installing npm dependencies..." -ForegroundColor Cyan
    Push-Location $FrontendDir
    & $NpmCmd.Source install
    Pop-Location
}

$BackendArgs = @("-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000")
if (-not $NoReload) {
    $BackendArgs += "--reload"
}

Write-Host "[Backend]  Starting FastAPI on http://localhost:8000 (Python: $PythonExe)" -ForegroundColor Cyan
$BackendProc = Start-Process -FilePath $PythonExe -ArgumentList $BackendArgs -WorkingDirectory $BackendDir -NoNewWindow -PassThru

Write-Host "[Frontend] Starting Next.js on http://localhost:3000" -ForegroundColor Cyan
$FrontendProc = Start-Process -FilePath $NpmCmd.Source -ArgumentList @("run", "dev") -WorkingDirectory $FrontendDir -NoNewWindow -PassThru

Write-Host ""
Write-Host "Both servers are starting:" -ForegroundColor Green
Write-Host "  -> App UI   : http://localhost:3000" -ForegroundColor White
Write-Host "  -> API Docs : http://localhost:8000/docs" -ForegroundColor White
Write-Host "Press Ctrl+C to stop both servers." -ForegroundColor DarkGray
Write-Host ""

if ($OpenBrowser) {
    Start-Sleep -Seconds 3
    Start-Process "http://localhost:3000"
}

function Stop-AllProcesses {
    Write-Host "`nShutting down AI Kamishibai servers..." -ForegroundColor Yellow
    foreach ($proc in @($FrontendProc, $BackendProc)) {
        if ($proc -and -not $proc.HasExited) {
            try {
                & taskkill /PID $proc.Id /T /F 2>$null | Out-Null
            } catch {
                Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
            }
        }
    }
    Write-Host "All servers stopped." -ForegroundColor Green
}

try {
    while ($true) {
        if ($BackendProc.HasExited) {
            Write-Host "[Backend] Process exited with code $($BackendProc.ExitCode)." -ForegroundColor Red
            break
        }
        if ($FrontendProc.HasExited) {
            Write-Host "[Frontend] Process exited with code $($FrontendProc.ExitCode)." -ForegroundColor Red
            break
        }
        Start-Sleep -Milliseconds 500
    }
}
finally {
    Stop-AllProcesses
}
