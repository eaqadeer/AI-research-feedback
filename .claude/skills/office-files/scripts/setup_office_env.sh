#!/usr/bin/env bash
# Create a dedicated venv with the Paper Office forks and verify it.
# Usage: bash setup_office_env.sh [venv_dir]   (default: .venv-office)
set -euo pipefail

VENV="${1:-.venv-office}"
# Pinned: the forks are young (v0.2.x). Review release notes before bumping.
PKGS=(paper-docx==0.2.0 paper-xlsx==0.2.1 paper-pptx==0.2.0)

python3 -m venv "$VENV"
PY="$VENV/bin/python"
"$PY" -m pip install -q --upgrade pip
# The forks own the same import names as the legacy libraries; never mix them.
"$PY" -m pip uninstall -q -y python-docx python-pptx openpyxl paper-docx paper-pptx paper-xlsx || true
"$PY" -m pip install -q "${PKGS[@]}"

"$PY" -m paper_docx_doctor
"$PY" -m paper_pptx_doctor
"$VENV/bin/paper-xlsx-doctor"
echo "Ready. Activate with: source $VENV/bin/activate"
echo "Do not pip install anything else into this venv (see SKILL.md section 1)."
