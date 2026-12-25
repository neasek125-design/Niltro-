@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist .venv (
  echo First run: installing... ^(about 2 minutes^)
  py -3 -m venv .venv || python -m venv .venv
  .venv\Scripts\python -m pip install --upgrade pip
  .venv\Scripts\pip install -r requirements.txt
)
.venv\Scripts\python nova.py %*
pause
