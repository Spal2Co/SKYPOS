@echo off
set SKPPOS_DATA=%ProgramData%\SKPPOS
if not exist "%SKPPOS_DATA%" mkdir "%SKPPOS_DATA%"
cd /d "%~dp0app"
"%~dp0node.exe" skppos-server.js >> "%SKPPOS_DATA%\server.log" 2>&1
