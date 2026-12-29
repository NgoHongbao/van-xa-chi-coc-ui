@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   GUILD MANAGER - BANG CHIEN PLANNER
echo ==========================================
echo.
echo Nhan Ctrl+C de dung server.
echo.
if exist "backend\.env" if exist "backend\node_modules\mongodb" goto local
node .local-static-server.mjs --open
goto end
:local
node local-web.mjs --open
:end
pause
