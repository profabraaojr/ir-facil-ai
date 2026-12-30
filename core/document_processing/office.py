"""DOCX e XLSX tratados como arquivos hostis: limites de tamanho, sem macros, XML seguro."""
from __future__ import annotations

import zipfile
from pathlib import Path

import defusedxml.ElementTree as ET
import openpyxl

MAX_DESCOMPRIMIDO = 30 * 1024 * 1024
MAX_CELULAS = 50_000


def ler_docx(caminho: Path) -> str:
    with zipfile.ZipFile(caminho) as z:
        info = {i.filename: i for i in z.infolist()}
        if "word/document.xml" not in info:
            raise ValueError("DOCX inválido")
        if sum(i.file_size for i in info.values()) > MAX_DESCOMPRIMIDO:
            raise ValueError("arquivo descomprimido grande demais")
        raiz = ET.fromstring(z.read("word/document.xml"))
    ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    return "\n".join("".join(t.text or "" for t in p.iter(f"{ns}t")) for p in raiz.iter(f"{ns}p"))


def ler_xlsx(caminho: Path) -> str:
    with zipfile.ZipFile(caminho) as z:
        if sum(i.file_size for i in z.infolist()) > MAX_DESCOMPRIMIDO:
            raise ValueError("arquivo descomprimido grande demais")
    wb = openpyxl.load_workbook(caminho, read_only=True, data_only=True)  # data_only: nunca avalia fórmulas
    linhas, n = [], 0
    for ws in wb.worksheets:
        for row in ws.iter_rows(values_only=True):
            linhas.append(" ".join("" if c is None else str(c) for c in row))
            n += len(row)
            if n > MAX_CELULAS:
                raise ValueError("planilha grande demais")
    wb.close()
    return "\n".join(linhas)
