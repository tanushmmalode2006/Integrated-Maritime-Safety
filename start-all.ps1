# Indian Coast Guard - Maritime Surveillance & SAR Command System (ICG-MCSS)
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "   INDIAN COAST GUARD - MARITIME SURVEILLANCE & SAR COMMAND SYSTEM" -ForegroundColor Cyan
Write-Host "   Ministry of Defence, Govt of India | NIE Mysuru Dept of ECE   " -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

$root = $PSScriptRoot

Write-Host "`n[1/3] Starting Coast Guard Backend & Embedded MQTT on Port 5000 & 1883..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm run dev"

Start-Sleep -Seconds 3

Write-Host "[2/3] Starting Coast Guard Operations Portal on http://localhost:5173..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Start-Sleep -Seconds 2

Write-Host "[3/3] Starting Virtual Fleet & Coastal Telemetry Simulator..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\simulator'; npm run dev"

Write-Host "`nAll Coast Guard services successfully launched in background sessions!" -ForegroundColor Yellow
Write-Host "Command Portal: http://localhost:5173" -ForegroundColor White
Write-Host "Backend API:    http://localhost:5000/api" -ForegroundColor White
Write-Host "MQTT Broker:    mqtt://localhost:1883" -ForegroundColor White
