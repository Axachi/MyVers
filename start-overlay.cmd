@echo off
rem MyVers overlay: starts the local web server if it is not running, then opens
rem the overlay in its own small Edge window (no tabs or address bar).
rem Pin it on top of the game with PowerToys: click it and press Win+Ctrl+T.
setlocal
set PORT=8765
set URL=http://127.0.0.1:%PORT%/#overlay

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if errorlevel 1 (
  echo Starting the MyVers server on port %PORT%...
  start "MyVers server" /min python -m http.server %PORT% --bind 127.0.0.1 --directory "%~dp0myvers"
  timeout /t 2 /nobreak >nul
)

set EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe
if not exist "%EDGE%" set EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe
if exist "%EDGE%" (
  start "" "%EDGE%" --app=%URL% --window-size=460,900
) else (
  start "" %URL%
)
endlocal
