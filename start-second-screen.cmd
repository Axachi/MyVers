@echo off
rem MyVers second screen: big live cards and the overlay, full size on your other monitor (good on a touch screen).
rem Starts the MyVers helper if it is not running. start-second-screen.cmd 2 picks monitor 2.
setlocal
set PORT=47800
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if errorlevel 1 (
  echo Starting MyVers...
  start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\shard-watch.ps1" -Site "%~dp0myvers" -Tray
  timeout /t 4 /nobreak >nul
)
set SCREEN=%~1
if "%SCREEN%"=="" set SCREEN=0
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\second-screen.ps1" -Screen %SCREEN%
endlocal
