@echo off
rem MyVers overlay: starts the MyVers helper if it is not running, then opens
rem the overlay in its own small Edge window (no tabs or address bar).
rem The window pins itself on top of the game (play in Borderless window mode); close it to unpin.
rem Optional: start-overlay.cmd 70 sets the window to 70% opacity; start-overlay.cmd 85 notitle also hides the title bar.
setlocal
set PORT=47800
rem ?v=%RANDOM% makes Edge load the newest page instead of an old cached copy
set URL=http://localhost:%PORT%/?v=%RANDOM%#overlay

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if errorlevel 1 (
  echo Starting MyVers...
  start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\shard-watch.ps1" -Site "%~dp0myvers" -Tray
  timeout /t 3 /nobreak >nul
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
set NOTITLE=
if /i "%~2"=="notitle" set NOTITLE=-NoTitle
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\overlay-opacity.ps1" -Percent %OPACITY% -Top %NOTITLE%
endlocal
