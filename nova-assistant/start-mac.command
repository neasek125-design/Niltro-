#!/bin/bash
cd "$(dirname "$0")"
if [ ! -d .venv ]; then
  echo "First run: installing... (about 2 minutes)"
  if command -v brew >/dev/null; then brew list portaudio >/dev/null 2>&1 || brew install portaudio; fi
  python3 -m venv .venv
  .venv/bin/pip install --upgrade pip
  .venv/bin/pip install -r requirements.txt
fi
.venv/bin/python nova.py "$@"
