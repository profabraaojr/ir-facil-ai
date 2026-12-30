"""OCR via Tesseract (processo local, sem rede). Resultado de OCR nunca é verdade automática."""
from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

_PADRAO = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
TESSDATA = Path(os.environ.get("LOCALAPPDATA", "~")) / "IRFacilAI" / "tessdata"


def _exe() -> str:
    achado = shutil.which("tesseract")
    if achado:
        return achado
    if _PADRAO.exists():
        return str(_PADRAO)
    raise RuntimeError("Tesseract não encontrado")


def ocr_imagem(caminho: Path, idioma: str = "por", timeout: int = 90) -> str:
    env = {**os.environ, "TESSDATA_PREFIX": str(TESSDATA)}
    r = subprocess.run(
        [_exe(), str(caminho), "stdout", "-l", idioma],
        capture_output=True, text=True, encoding="utf-8", timeout=timeout, env=env, check=False,
    )
    if r.returncode != 0:
        raise RuntimeError("falha no OCR")
    return r.stdout
