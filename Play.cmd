@echo off
cd /d "%~dp0"
curl.exe -fsS http://localhost:4174/ | findstr /C:"Rush Club" >nul
if not errorlevel 1 (
 start "" http://localhost:4174
 exit /b
)
start "" http://localhost:4174
node server.js
pause

