@echo off
setlocal
title O WebLLM Uninstaller
set "ROOT=%~dp0"
echo.
echo  O WEBLLM - COMPLETE LOCAL UNINSTALL
echo  ===================================
echo.
echo This removes the entire O WebLLM folder:
echo %ROOT%
echo.
echo It deletes the local app files, backend, dependencies, settings,
echo encrypted Composio key, backend token (.env), and this uninstaller.
echo It does NOT delete your GitHub repository or revoke app connections
echo inside Composio or other services.
echo.
set /p "CONFIRM=Type DELETE O to permanently remove this folder: "
if /I not "%CONFIRM%"=="DELETE O" (
  echo.
  echo Cancelled. Nothing was deleted.
  pause
  exit /b 0
)
if "%ROOT:~3%"=="" (
  echo Safety stop: refusing to delete a drive root.
  pause
  exit /b 1
)
if not exist "%ROOT%server.js" (
  echo Safety stop: this does not look like the O WebLLM folder.
  pause
  exit /b 1
)
if exist "%ROOT%o-server.pid" (
  for /f "usebackq delims=" %%P in ("%ROOT%o-server.pid") do (
    taskkill /PID %%P /T /F >nul 2>&1
  )
)
cd /d "%TEMP%"
echo.
echo Uninstall started. The complete local O folder will now be removed.
start "" /b cmd /c "timeout /t 2 /nobreak >nul & rd /s /q ""%ROOT%"""
exit /b 0
