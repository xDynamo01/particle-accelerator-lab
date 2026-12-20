@echo off
cd /d "%~dp0"
if not exist node_modules (
  call npm ci || goto fail
)
if not exist .venv (
  uv sync --locked --python 3.11 || goto fail
)
call npm run dev
exit /b
:fail
echo Confira as dependencias no README.md.
pause
exit /b 1
