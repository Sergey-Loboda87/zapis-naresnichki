param(
  [ValidateSet('client', 'master', 'all')]
  [string]$App = 'client'
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$localDir = Join-Path $env:LOCALAPPDATA 'FoxLashes'
New-Item -ItemType Directory -Force -Path $localDir | Out-Null

$useHttps =
  (Test-Path (Join-Path $root 'certs\local-cert.pem')) -and
  (Test-Path (Join-Path $root 'certs\local-key.pem'))
$protocol = if ($useHttps) { 'https' } else { 'http' }

if ($useHttps) {
  $env:HTTPS = '1'
}

function Test-Port([int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient

  try {
    $async = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
    if (-not $async.AsyncWaitHandle.WaitOne(500)) { return $false }
    $client.EndConnect($async)
    return $true
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

function Wait-Port([int]$Port, [int]$TimeoutSeconds) {
  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)

  while ((Get-Date) -lt $deadline) {
    if (Test-Port $Port) { return $true }
    Start-Sleep -Milliseconds 400
  }

  return $false
}

$postgres = 'C:\Users\Public\pgsql-17-native\bin\postgres.exe'

if (-not (Test-Port 5433) -and (Test-Path $postgres)) {
  Start-Process -FilePath $postgres -WorkingDirectory $root -WindowStyle Hidden -ArgumentList @(
    '-D', 'C:\Users\Public\pgdata\zapis',
    '-p', '5433',
    '-c', 'listen_addresses=127.0.0.1'
  )
  [void](Wait-Port 5433 30)
}

if (-not (Test-Port 3001)) {
  Start-Process -FilePath 'npm.cmd' -WorkingDirectory $root -WindowStyle Hidden -ArgumentList @(
    'run', 'dev:server'
  )
  [void](Wait-Port 3001 90)
}

$needBuild = -not (Test-Path (Join-Path $root 'dist\index.html')) -or
  -not (Test-Path (Join-Path $root 'dist-master\index.html'))

if ($needBuild) {
  Start-Process -FilePath 'npm.cmd' -WorkingDirectory $root -WindowStyle Hidden -Wait -ArgumentList @(
    'run', 'build'
  )
}

$node = (Get-Command node.exe).Source
$vite = Join-Path $root 'node_modules\vite\bin\vite.js'

if (-not (Test-Port 4173)) {
  Start-Process -FilePath $node -WorkingDirectory $root -WindowStyle Hidden -ArgumentList @(
    "`"$vite`"", 'preview', '--host', '0.0.0.0', '--port', '4173'
  )
  [void](Wait-Port 4173 30)
}

if (-not (Test-Port 4174)) {
  Start-Process -FilePath $node -WorkingDirectory $root -WindowStyle Hidden -ArgumentList @(
    "`"$vite`"", 'preview', '--mode', 'master', '--host', '0.0.0.0', '--port', '4174'
  )
  [void](Wait-Port 4174 30)
}

$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
if (-not (Test-Path $chrome)) {
  $chrome = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
}

$apps = @(
  @{ Name = 'client'; Url = "${protocol}://localhost:4173/"; Profile = 'client-profile' },
  @{ Name = 'master'; Url = "${protocol}://localhost:4174/master"; Profile = 'master-profile' }
)

$selected = if ($App -eq 'all') {
  $apps
} else {
  $apps | Where-Object { $_.Name -eq $App }
}

foreach ($item in $selected) {
  $profilePath = Join-Path $localDir $item.Profile
  New-Item -ItemType Directory -Force -Path $profilePath | Out-Null

  Start-Process -FilePath $chrome -ArgumentList @(
    "`"--app=$($item.Url)`"",
    "`"--user-data-dir=$profilePath`"",
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=Translate'
  )
}
