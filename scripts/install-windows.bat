@echo off
setlocal enabledelayedexpansion
title md2pdf-context — Windows Installer

echo.
echo  md2pdf-context Installer
echo  ========================
echo.

:: ── Admin Check ──────────────────────────────────────────────────────────────
net session >nul 2>&1
if errorlevel 1 (
    echo [!] Please run as Administrator (Right-click -> Run as administrator)
    pause
    exit /b 1
)
echo [1/4] Admin rights: OK

:: ── Node.js Check ────────────────────────────────────────────────────────────
where node >nul 2>&1
if not errorlevel 1 (
    for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
    echo [2/4] Node.js !NODE_VER!: OK
    goto :install
)

:: Manual path search
for %%P in (
    "%ProgramFiles%\nodejs"
    "%ProgramFiles(x86)%\nodejs"
    "%LOCALAPPDATA%\Programs\nodejs"
) do (
    if exist "%%~P\node.exe" (
        set "PATH=%%~P;!PATH!"
        echo [2/4] Node.js found at %%~P: OK
        goto :install
    )
)

echo.
echo [ERROR] Node.js not found!
echo Please install from https://nodejs.org (LTS version)
echo Then run this installer again.
echo.
pause
exit /b 1

:install
:: ── npm install ───────────────────────────────────────────────────────────────
echo.
echo [3/4] Installing dependencies (this may take a moment)...
echo.
cd /d "%~dp0.."
call npm install
if errorlevel 1 (
    echo [ERROR] npm install failed!
    pause
    exit /b 1
)
echo [3/4] Dependencies installed: OK

:: ── Registry Entry ───────────────────────────────────────────────────────────
echo [4/4] Setting up right-click context menu...

set "BAT=%~dp0convert_to_pdf.bat"

reg add "HKEY_CLASSES_ROOT\SystemFileAssociations\.md\shell\md2pdf" /ve /d "Convert to PDF" /f >nul
reg add "HKEY_CLASSES_ROOT\SystemFileAssociations\.md\shell\md2pdf" /v "Icon" /d "shell32.dll,269" /f >nul
reg add "HKEY_CLASSES_ROOT\SystemFileAssociations\.md\shell\md2pdf\command" /ve /d "cmd.exe /c \"\"%BAT%\" \"%1\"\"" /f >nul

:: Also add folder right-click for batch conversion
reg add "HKEY_CLASSES_ROOT\Directory\shell\md2pdf" /ve /d "Convert all MD to PDF" /f >nul
reg add "HKEY_CLASSES_ROOT\Directory\shell\md2pdf" /v "Icon" /d "shell32.dll,269" /f >nul
reg add "HKEY_CLASSES_ROOT\Directory\shell\md2pdf\command" /ve /d "cmd.exe /c \"\"%BAT%\" \"%1\"\"" /f >nul

echo [4/4] Context menu registered: OK

echo.
echo ============================================
echo   Installation complete!
echo.
echo   Right-click any .md file and choose
echo   "Convert to PDF"
echo.
echo   Or right-click a folder to convert
echo   all Markdown files at once.
echo ============================================
echo.
pause
exit /b 0
