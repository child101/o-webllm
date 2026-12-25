@echo off
setlocal
title O WebLLM Launcher
cd /d "%~dp0"
echo.
echo  O WEBLLM - START
echo  ==============================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Trying to install the Node.js LTS version with Windows Package Manager...
  where winget >nul 2>&1
  if errorlevel 1 (
    echo Windows Package Manager was not found.
    echo Opening the official Node.js download page.
    start "" "https://nodejs.org/en/download"
    echo Install Node.js 20 or newer, then run START-O.bat again.
    pause
    exit /b 1
  )
  winget install --id OpenJS.NodeJS.LTS --exact --silent --accept-package-agreements --accept-source-agreements
  set "PATH=%ProgramFiles%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%PATH%"
)
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js installation was not detected yet. Close this window, reopen START-O.bat.
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=20?0:1)"
if errorlevel 1 (
  echo O requires Node.js 20 or newer. Please update Node.js and try again.
  start "" "https://nodejs.org/en/download"
  pause
  exit /b 1
)

if not exist "node_modules\@composio\core\package.json" (
  echo Installing O backend dependencies. This is only needed the first time.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)

node setup.js
if errorlevel 1 (
  echo O setup did not complete.
  pause
  exit /b 1
)
if exist ".env" attrib +h ".env" >nul 2>&1

echo.
echo Starting O backend...
start "O WebLLM Backend" /D "%~dp0" node server.js
echo.
echo Enter your backend vault password in the O WebLLM Backend window.
echo Waiting for the backend to unlock...
for /L %%I in (1,1,90) do (
  curl --silent --output nul "http://127.0.0.1:3000"
  if not errorlevel 1 goto BACKEND_READY
  timeout /t 1 /nobreak >nul
)
echo.
echo O did not start. Check the O WebLLM Backend window for an error.
pause
exit /b 1

:BACKEND_READY
start "" "http://127.0.0.1:3000"
echo O is opening in your browser.
echo Leave the O WebLLM Backend window open while using O.
echo.
exit /b 0
