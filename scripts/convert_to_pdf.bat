@echo off
setlocal

set "INPUT=%~1"
set "INPUTNAME=%~nx1"
set "SCRIPT_DIR=%~dp0.."
set "CLI=%SCRIPT_DIR%\bin\cli.js"

:: Node PATH sicherstellen
for %%P in (
    "%ProgramFiles%\nodejs"
    "%ProgramFiles(x86)%\nodejs"
    "%LOCALAPPDATA%\Programs\nodejs"
) do (
    if exist "%%~P\node.exe" set "PATH=%%~P;%PATH%"
)

echo.
echo  md2pdf — Converting: %INPUTNAME%
echo.

node "%CLI%" "%INPUT%"

if errorlevel 1 (
    echo.
    echo  [FAILED] Could not create PDF.
    pause
) else (
    timeout /t 2 >nul
)
exit /b 0
