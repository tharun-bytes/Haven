@echo off
title HAVEN — 1.0m Planar Wi-Fi CSI Visualizer
echo ============================================================
echo   HAVEN - 1.0m Planar Wi-Fi CSI Motion Visualizer
echo ============================================================

cd /d "%~dp0"

set PYTHON_EXE=.venv\Scripts\python.exe
if not exist "%PYTHON_EXE%" (
    if exist "backend\.venv\Scripts\python.exe" (
        set PYTHON_EXE=backend\.venv\Scripts\python.exe
    ) else (
        set PYTHON_EXE=python
    )
)

echo [1/3] Starting FastAPI Backend on http://127.0.0.1:8001 ...
start "HAVEN Backend (8001)" cmd /k "%PYTHON_EXE% -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8001 --reload"

echo [2/3] Starting React Vite Frontend (npm run dev) ...
start "HAVEN Frontend (3000)" cmd /k "npm run dev"

timeout /t 3 /nobreak >nul

echo [3/3] Starting Serial Hardware Bridge on COM8 ...
start "HAVEN Serial Bridge (COM8)" cmd /k "%PYTHON_EXE% serial_hardware_bridge.py --port COM8"

timeout /t 3 /nobreak >nul
start http://127.0.0.1:3000/dashboard/overview
echo Done! All 3 services launched.
