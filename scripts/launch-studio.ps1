param([switch]$NoBrowser)
# Opens the local Content Studio: starts the server if it is not running, then opens the browser.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Test-Studio {
  $client = $null
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect('127.0.0.1', 4322, $null, $null)
    if (-not $iar.AsyncWaitHandle.WaitOne(300, $false)) { return $false }
    $client.EndConnect($iar)
    return $true
  } catch {
    return $false
  } finally {
    if ($client) { try { $client.Close() } catch {} }
  }
}

if (-not (Test-Studio)) {
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) {
    Write-Error 'Node.js was not found. Install Node.js 22+ and try again.'
    exit 1
  }
  Start-Process -FilePath $node.Source -ArgumentList @('scripts/studio.mjs') -WorkingDirectory $root -WindowStyle Minimized
  for ($i = 0; $i -lt 80; $i++) {
    if (Test-Studio) { break }
    Start-Sleep -Milliseconds 250
  }
  if (-not (Test-Studio)) {
    Write-Error 'Content Studio did not start on http://127.0.0.1:4322'
    exit 1
  }
}

if (-not $NoBrowser) {
  Start-Process 'http://127.0.0.1:4322'
}
