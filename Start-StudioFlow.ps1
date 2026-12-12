param([switch]$SkipStorage)
$ErrorActionPreference = 'Stop'
$projectDirectory = $PSScriptRoot
$logDirectory = [IO.Path]::GetFullPath((Join-Path $projectDirectory '../../work/studioflow-logs'))
New-Item -ItemType Directory -Force -Path $logDirectory | Out-Null
Push-Location $projectDirectory
try {
  if (!(Test-Path '.env')) { throw 'Create .env from .env.example and configure the database first. See README.md.' }
  if (!(Test-Path '.next/BUILD_ID')) { throw 'Run npm ci, migrations, seed, and npm run build first. See README.md.' }
  docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop, then run this script again.' }
  docker compose up -d postgres
  if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL could not be started.' }
  $nodePath = (Get-Command node).Source
  if (!$SkipStorage -and !(Get-NetTCPConnection -LocalPort 9000 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath $nodePath -ArgumentList @('scripts/storage-dev.cjs') -WorkingDirectory $projectDirectory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDirectory 'storage.log') -RedirectStandardError (Join-Path $logDirectory 'storage-error.log')
  }
  if (!(Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process -FilePath $nodePath -ArgumentList @('node_modules/next/dist/bin/next','start','--hostname','127.0.0.1') -WorkingDirectory $projectDirectory -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDirectory 'app.log') -RedirectStandardError (Join-Path $logDirectory 'app-error.log')
  }
  Write-Output 'StudioFlow starts at http://localhost:3000. Logs are in work/studioflow-logs.'
} finally { Pop-Location }
