@echo off
echo ============================================================
echo   HAVEN - Starting Full Stack + Hardware Bridge (Port 8001)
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
start "Heaven Backend" cmd /k "%PYTHON_EXE% -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8001 --reload"

echo [2/3] Starting React Vite Dashboard on http://127.0.0.1:3000 ...
start "Heaven Frontend" cmd /k "npm run dev"

timeout /t 3 /nobreak >nul

echo [3/3] Starting ESP32 Serial Hardware Bridge on COM8 ...
start "Heaven Hardware Bridge" cmd /k "%PYTHON_EXE% serial_hardware_bridge.py --port COM8"

timeout /t 3 /nobreak >nul
start http://127.0.0.1:3000/dashboard/overview
echo Done! All 3 services are running in separate windows.
