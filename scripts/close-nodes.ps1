$processes = Get-Process -Name node -ErrorAction SilentlyContinue

foreach ($p in $processes) {
    $p.CloseMainWindow() | Out-Null  # Señal suave
}

Start-Sleep -Seconds 2  # Espera

# Si quedó alguno, forzar
Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force

[Console]::ResetColor()
Clear-Host
Write-Host "Procesos Node cerrados correctamente" -ForegroundColor Green
