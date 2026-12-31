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


def ocr_palavras(caminho: Path, idioma: str = "por", timeout: int = 90) -> list[dict]:
    """Palavras com caixa delimitadora (para indicar visualmente onde olhar)."""
    env = {**os.environ, "TESSDATA_PREFIX": str(TESSDATA)}
    r = subprocess.run(
        [_exe(), str(caminho), "stdout", "-l", idioma, "-c", "tessedit_create_tsv=1"],  # sem depender de configs/tsv
        capture_output=True, text=True, encoding="utf-8", timeout=timeout, env=env, check=False)
    if r.returncode != 0:
        raise RuntimeError("falha no OCR")
    out = []
    for linha in r.stdout.splitlines()[1:]:
        c = linha.split("\t")
        if len(c) == 12 and c[11].strip() and float(c[10]) > 30:
            out.append({"texto": c[11], "x": int(c[6]), "y": int(c[7]), "w": int(c[8]), "h": int(c[9])})
    return out
