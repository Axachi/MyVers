@echo off
rem MyVers shard watch, for when you use MyVers online (GitHub Pages or claude.ai).
rem Runs in the background with a MyVers icon by the clock; right-click it to quit.
start "" "%SystemRoot%\System32\conhost.exe" --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0tools\shard-watch.ps1" -Site "%~dp0myvers" -Tray
