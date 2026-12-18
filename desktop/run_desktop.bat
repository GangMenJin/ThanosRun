@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>&1
if errorlevel 1 (
  echo Python 3.10 or later is required. Install Python and add it to PATH.
  pause
  exit /b 1
)
if /i "%~1"=="software" set "THANOS_RUN_SOFTWARE=1"
if /i "%~1"=="enable-gpu" set "THANOS_RUN_FORCE_GPU=1"
python -c "import PySide6.QtWebEngineWidgets" >nul 2>&1
if errorlevel 1 (
  python -m pip install -r requirements.txt
  if errorlevel 1 (
    echo Failed to install PySide6.
    pause
    exit /b 1
  )
)
start "" pythonw desktop_app.py %*
if errorlevel 1 (
  echo Failed to launch the desktop app.
  pause
  exit /b 1
)
