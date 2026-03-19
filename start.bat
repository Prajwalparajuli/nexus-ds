@echo off
title Nexus DS
cd /d "%~dp0"
echo.
echo   ========================================
echo     Nexus DS — Data Science Workbench
echo   ========================================
echo.

:: Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo   [ERROR] Node.js is not installed.
    echo   Please install it from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Install dependencies if node_modules doesn't exist
if not exist "node_modules" (
    echo   Installing dependencies...
    echo.
    call npm install
    echo.
)

echo   Starting Nexus DS...
echo   The app will open in your browser shortly.
echo.
echo   Press Ctrl+C to stop the server.
echo.

:: Start dev server and open browser after a short delay
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:5173"
call npm run dev
