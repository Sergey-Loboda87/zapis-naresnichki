$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$desktop = [Environment]::GetFolderPath('Desktop')
$localDir = Join-Path $env:LOCALAPPDATA 'FoxLashes'
$launcher = Join-Path $root 'scripts\launch-app.ps1'
$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'

New-Item -ItemType Directory -Force -Path $localDir | Out-Null

function New-Ico([string]$PngPath, [string]$IcoPath) {
  $png = [System.IO.File]::ReadAllBytes($PngPath)
  $stream = New-Object System.IO.MemoryStream
  $writer = New-Object System.IO.BinaryWriter($stream)

  $writer.Write([UInt16]0)
  $writer.Write([UInt16]1)
  $writer.Write([UInt16]1)
  $writer.Write([Byte]192)
  $writer.Write([Byte]192)
  $writer.Write([Byte]0)
  $writer.Write([Byte]0)
  $writer.Write([UInt16]1)
  $writer.Write([UInt16]32)
  $writer.Write([UInt32]$png.Length)
  $writer.Write([UInt32]22)
  $writer.Write($png)
  $writer.Flush()

  [System.IO.File]::WriteAllBytes($IcoPath, $stream.ToArray())
  $writer.Dispose()
  $stream.Dispose()
}

$clientIconSource = Join-Path $root 'public\icons\pwa-192x192.png'
$masterIconSource = Join-Path $root 'public\icons\master-192x192.png'
$clientIcon = Join-Path $localDir 'client.ico'
$masterIcon = Join-Path $localDir 'master.ico'
New-Ico $clientIconSource $clientIcon
New-Ico $masterIconSource $masterIcon

$shell = New-Object -ComObject WScript.Shell

$shortcuts = @(
  @{
    File = 'FOX_LASHES — клиент.lnk'
    App = 'client'
    Description = 'Клиентское приложение FOX_LASHES'
    Icon = $clientIcon
  },
  @{
    File = 'FOX Мастер.lnk'
    App = 'master'
    Description = 'Приложение мастера FOX_LASHES'
    Icon = $masterIcon
  }
)

foreach ($item in $shortcuts) {
  $path = Join-Path $desktop $item.File
  $shortcut = $shell.CreateShortcut($path)

  $shortcut.TargetPath = $powershell
  $shortcut.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$launcher`" -App $($item.App)"
  $shortcut.WorkingDirectory = $root
  $shortcut.IconLocation = "$($item.Icon),0"
  $shortcut.Description = $item.Description
  $shortcut.Save()

  Write-Output "Created: $path"
}
