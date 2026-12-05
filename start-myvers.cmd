@echo off
rem MyVers: double-click to start. Opens MyVers in your browser and keeps Shard watch up to date.
rem Leave the black window open while you play; close it to stop. Nothing to install.
title MyVers (leave this window open while you play)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\shard-watch.ps1" -Site "%~dp0myvers" -Open "/"
if errorlevel 1 pause
