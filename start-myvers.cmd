@echo off
rem MyVers: double-click to start. Opens MyVers as an app in its own window and runs Shard watch
rem in the background, with a MyVers icon by the clock (right-click it to quit).
rem The first start also adds MyVers to the Start menu and the desktop. Nothing to install.
start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\shard-watch.ps1" -Site "%~dp0myvers" -Open / -Tray
