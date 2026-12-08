@echo off
title Indian Coast Guard - Maritime Surveillance & SAR Command System (ICG-MCSS)
color 0B
echo =====================================================================
echo    INDIAN COAST GUARD - MARITIME SURVEILLANCE & SAR COMMAND SYSTEM
echo    Ministry of Defence, Govt of India ^| NIE Mysuru Dept of ECE
echo =====================================================================
echo.

set ROOT_DIR=%~dp0
cd /d "%ROOT_DIR%"

echo [1/3] Starting Coast Guard Backend & Embedded MQTT Broker (Port 5000 ^& 1883)...
start "ICG Command Backend [Port 5000]" cmd /k "cd /d %ROOT_DIR%backend && npm run dev"

timeout /t 3 /nobreak >nul

echo [2/3] Starting Coast Guard Operations Portal (Port 5173)...
start "ICG Command Portal [Port 5173]" cmd /k "cd /d %ROOT_DIR%frontend && npm run dev"

timeout /t 3 /nobreak >nul

echo [3/3] Starting Virtual Fleet & Coastal Telemetry Simulator...
start "ICG Fleet & GPS Simulator" cmd /k "cd /d %ROOT_DIR%simulator && npm run dev"

timeout /t 2 /nobreak >nul

echo.
echo Opening Coast Guard Command Portal in your default browser...
start http://localhost:5173

echo.
echo =====================================================================
echo    ALL COAST GUARD SERVICES ARE ACTIVATED!
echo    Command Portal: http://localhost:5173
echo    Backend API:    http://localhost:5000/api
echo    MQTT Broker:    mqtt://localhost:1883
echo =====================================================================
echo To terminate all sessions, simply close the 3 command prompt windows.
pause
