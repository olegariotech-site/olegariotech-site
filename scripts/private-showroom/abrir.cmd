@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\parse5\package.json (
  call npm ci --omit=dev --ignore-scripts --no-audit --no-fund
  if errorlevel 1 goto fim
)
node manager.mjs
:fim
pause
