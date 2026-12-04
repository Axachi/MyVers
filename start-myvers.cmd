@echo off
rem MyVers: starts the local web server if it is not running, then opens the app
rem in your browser. Needs Python (python.org or Microsoft Store).
setlocal
set PORT=8765
set URL=http://127.0.0.1:%PORT%/?v=%RANDOM%

where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install it from https://www.python.org/downloads/ and run this again.
  pause
  exit /b 1
)

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if errorlevel 1 (
  echo Starting the MyVers server on port %PORT%...
  start "MyVers server" /min python -m http.server %PORT% --bind 127.0.0.1 --directory "%~dp0myvers"
  timeout /t 2 /nobreak >nul
)
start "" %URL%
endlocal
