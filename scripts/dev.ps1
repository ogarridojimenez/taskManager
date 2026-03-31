$ErrorActionPreference = 'Stop'

Write-Host 'Starting Vite dev server...'
$renderer = Start-Process -FilePath 'powershell' -ArgumentList @('-NoProfile', '-Command', 'Set-Location -Path "C:\Users\DELL\Desktop\taskManager"; npm run dev:renderer') -PassThru

$port = 5173
$maxWaitSeconds = 30
$waited = 0
while ($waited -lt $maxWaitSeconds) {
  $open = Test-NetConnection -ComputerName 'localhost' -Port $port -WarningAction SilentlyContinue
  if ($open.TcpTestSucceeded) { break }
  Start-Sleep -Seconds 1
  $waited++
}

if ($waited -ge $maxWaitSeconds) {
  Write-Warning 'Vite dev server did not become ready in time. Continuing anyway...'
}

$env:VITE_DEV_SERVER_URL = "http://localhost:$port"

Write-Host 'Building main/preload...'
npm run build:main
npm run build:preload

Write-Host 'Starting Electron...'
$env:VITE_DEV_SERVER_URL = "http://localhost:$port"; electron . ; Start-Sleep -Seconds 30
