@echo off
net session >nul 2>&1
if errorlevel 1 (
    echo Please run as Administrator!
    pause
    exit /b 1
)

echo Removing context menu entries...
reg delete "HKEY_CLASSES_ROOT\SystemFileAssociations\.md\shell\md2pdf" /f >nul 2>&1
reg delete "HKEY_CLASSES_ROOT\Directory\shell\md2pdf" /f >nul 2>&1

echo Done! Context menu entries removed.
echo (npm packages remain — run "npm uninstall -g md2pdf-context" to remove CLI)
pause
