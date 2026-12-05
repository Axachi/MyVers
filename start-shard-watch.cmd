@echo off
rem MyVers shard watch, for when you use MyVers online (GitHub Pages or claude.ai):
rem double-click it and leave the window open while you play; close it to stop.
title MyVers shard watch (leave this window open while you play)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\shard-watch.ps1" -Site "%~dp0myvers"
if errorlevel 1 pause
