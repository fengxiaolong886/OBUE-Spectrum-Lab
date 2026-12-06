@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or newer is required. Install Node.js and try again.
  pause
  exit /b 1
)
node "%~dp0local-open.cjs" %*
if errorlevel 1 (
  echo Launch failed. See the message above.
  pause
  exit /b 1
)
