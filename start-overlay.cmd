@echo off
rem MyVers overlay: starts the local web server if it is not running, then opens
rem the overlay in its own small Edge window (no tabs or address bar).
rem Pin it on top of the game with PowerToys: click it and press Win+Ctrl+T.
rem Optional: start-overlay.cmd 70 sets the window to 70% opacity.
setlocal
set PORT=8765
rem ?v=%RANDOM% makes Edge load the newest page instead of an old cached copy
set URL=http://127.0.0.1:%PORT%/?v=%RANDOM%#overlay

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

rem See-through window: start-overlay.cmd 70 opens it at 70% (default 85, 100 = solid)
set OPACITY=%~1
if "%OPACITY%"=="" set OPACITY=85
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\overlay-opacity.ps1" -Percent %OPACITY%
endlocal
