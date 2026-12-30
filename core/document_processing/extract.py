"""Leitura de documentos. Todo o conteúdo é DADO NÃO CONFIÁVEL: nunca vira instrução.

A extração gera apenas uma PROPOSTA (`confirmado=False`) com origem e confiança;
o usuário precisa confirmar antes de qualquer uso fiscal.
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from pathlib import Path

import pymupdf

MAX_BYTES = 25 * 1024 * 1024
MAX_PAGINAS = 60
EXTENSOES = {".pdf", ".docx", ".xlsx", ".csv", ".jpg", ".jpeg", ".png"}

TIPOS = {
    "informe_rendimentos": ("comprovante de rendimentos pagos", "informe de rendimentos"),
    "informe_bancario": ("informe de rendimentos financeiros", "informe bancário"),
    "recibo_medico": ("recibo", "serviços médicos", "consulta"),
    "comprovante_educacao": ("mensalidade", "instituição de ensino"),
    "previdencia": ("previdência", "pgbl", "vgbl"),
}
_CPF = re.compile(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b")
_CNPJ = re.compile(r"\b\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}\b")
_VALOR = re.compile(r"R\$\s*([\d.]+,\d{2})")
_ANO = re.compile(r"(?:ano[- ]calend[áa]rio|exerc[íi]cio)\D{0,10}(20\d{2})", re.IGNORECASE)
_INJECAO = re.compile(
    r"(ignore|desconsidere|esqueça).{0,40}(instru|regras|prompt)|you are now|system prompt|"
    r"(execute|rode|run)\s+(o\s+)?(comando|command|powershell|cmd)", re.IGNORECASE)


@dataclass
class Proposta:
    arquivo: str
    sha256: str
    tipo: str
    titular_cpf_mascarado: str | None
    ano_calendario: int | None
    valores: list[float]
    fonte_cnpj: str | None
    confianca: float
    alertas: list[str] = field(default_factory=list)
    confirmado: bool = False  # sempre False na extração


def _mascarar(cpf: str) -> str:
    return f"***.{cpf[4:7]}.***-**"


def _valor(s: str) -> float:
    return float(s.replace(".", "").replace(",", "."))


def hash_arquivo(caminho: Path) -> str:
    h = hashlib.sha256()
    with caminho.open("rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def ler_texto_pdf(caminho: Path) -> str:
    if caminho.stat().st_size > MAX_BYTES:
        raise ValueError("arquivo grande demais")
    with pymupdf.open(caminho) as doc:
        if doc.page_count > MAX_PAGINAS:
            raise ValueError("documento com páginas demais")
        return "\n".join(p.get_text() for p in doc)


def classificar(texto: str) -> str:
    t = texto.lower()
    pontos = {k: sum(s in t for s in v) for k, v in TIPOS.items()}
    melhor = max(pontos, key=pontos.get)
    return melhor if pontos[melhor] else "desconhecido"


def analisar_texto(texto: str, arquivo: str, sha: str, ano_esperado: int = 2026) -> Proposta:
    alertas: list[str] = []
    if _INJECAO.search(texto):
        alertas.append("Texto parecido com instrução para a IA foi encontrado no documento e IGNORADO.")
    tipo = classificar(texto)
    cpfs = _CPF.findall(texto)
    cnpjs = _CNPJ.findall(texto)
    anos = [int(a) for a in _ANO.findall(texto)]
    valores = [_valor(v) for v in _VALOR.findall(texto)]
    ano = anos[0] if anos else None
    if ano is not None and ano != ano_esperado:
        alertas.append(f"Documento de outro ano-calendário ({ano}); esperado {ano_esperado}.")
    if len(set(cpfs)) > 1:
        alertas.append("Mais de um CPF no documento: confirme quem é o titular.")
    conf = 0.2 * (tipo != "desconhecido") + 0.2 * bool(cpfs) + 0.2 * (ano == ano_esperado) \
        + 0.2 * bool(valores) + 0.2 * bool(cnpjs)
    if conf < 0.6:
        alertas.append("Extração com baixa confiança: confira tudo com o documento original.")
    return Proposta(arquivo, sha, tipo, _mascarar(cpfs[0]) if cpfs else None, ano, valores,
                    cnpjs[0] if cnpjs else None, round(conf, 2), alertas)


def analisar_arquivo(caminho: Path, ano_esperado: int = 2026) -> Proposta:
    caminho = caminho.resolve()
    if caminho.suffix.lower() not in EXTENSOES:
        raise ValueError("formato não suportado")
    ext = caminho.suffix.lower()
    if caminho.stat().st_size > MAX_BYTES:
        raise ValueError("arquivo grande demais")
    if ext == ".pdf":
        texto, via_ocr = ler_texto_pdf(caminho), False
        if len(texto.strip()) < 30:  # PDF digitalizado: sem camada de texto
            texto, via_ocr = _ocr_pdf(caminho), True
    elif ext in {".jpg", ".jpeg", ".png"}:
        from .ocr import ocr_imagem
        texto, via_ocr = ocr_imagem(caminho), True
    elif ext == ".docx":
        from .office import ler_docx
        texto, via_ocr = ler_docx(caminho), False
    elif ext == ".xlsx":
        from .office import ler_xlsx
        texto, via_ocr = ler_xlsx(caminho), False
    elif ext == ".csv":
        texto, via_ocr = caminho.read_text(encoding="utf-8", errors="replace")[:200_000], False
    else:
        raise NotImplementedError(f"formato {ext} ainda não suportado")
    p = analisar_texto(texto, caminho.name, hash_arquivo(caminho), ano_esperado)
    if via_ocr:
        p.confianca = round(p.confianca * 0.8, 2)
        p.alertas.append("Texto obtido por OCR: confira cada valor com o documento original.")
    return p


def _ocr_pdf(caminho: Path) -> str:
    import tempfile

    from .ocr import ocr_imagem
    partes = []
    with pymupdf.open(caminho) as doc, tempfile.TemporaryDirectory() as tmp:
        for i, pg in enumerate(doc):
            img = Path(tmp) / f"p{i}.png"
            pg.get_pixmap(dpi=200).save(img)
            partes.append(ocr_imagem(img))
    return "\n".join(partes)


class IndiceDuplicados:
    def __init__(self) -> None:
        self._vistos: dict[str, str] = {}

    def registrar(self, p: Proposta) -> str | None:
        """Retorna o nome do arquivo original se for duplicata, senão None."""
        if p.sha256 in self._vistos:
            return self._vistos[p.sha256]
        self._vistos[p.sha256] = p.arquivo
        return None


def pasta_autorizada(caminho: Path, pastas: list[Path]) -> bool:
    c = caminho.resolve()
    return any(c.is_relative_to(p.resolve()) for p in pastas)


_PROIBIDAS = ("windows", "program files", "program files (x86)", "programdata", "$recycle.bin")


def pasta_permitida_para_autorizar(d: Path) -> bool:
    """Impede autorizar a raiz do disco ou pastas do sistema (nada de varredura indiscriminada)."""
    d = d.resolve()
    if d == Path(d.anchor) or d.parent == Path(d.anchor) and d.name.lower() in _PROIBIDAS:
        return False
    if d == Path.home().resolve():  # pasta pessoal inteira é ampla demais
        return False
    return not any(parte.lower() in _PROIBIDAS for parte in d.parts[1:2])
