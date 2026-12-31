"""RAG local simples (TF-IDF, sem rede, sem modelo de embeddings).

Base: links oficiais verificados + regras do exercício (inclusive o fato de estarem pendentes).
"""
from __future__ import annotations

import json
import math
import re
import sys
import unicodedata
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

RAIZ = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parents[2]))  # _MEIPASS: executável empacotado
LINKS = RAIZ / "knowledge" / "official_sources" / "links.json"
FAQ = RAIZ / "knowledge" / "faq.json"


_PARADA = {"qual", "quais", "como", "para", "que", "uma", "uns", "dos", "das", "meu", "minha", "mais",
           "com", "por", "sobre", "onde", "quando", "quanto", "preciso", "posso", "fazer", "esta",
           "isso", "essa", "esse", "tenho", "tem", "ter", "algum", "alguma", "pode", "podem", "entre", "nos", "nas"}


def _tokens(t: str) -> list[str]:
    t = unicodedata.normalize("NFKD", t.lower()).encode("ascii", "ignore").decode()
    palavras = [w for w in re.findall(r"[a-z0-9]{3,}", t) if w not in _PARADA]
    return [w[:-1] if len(w) > 4 and w.endswith("s") else w for w in palavras]  # plural = singular


@dataclass(frozen=True)
class Trecho:
    id: str
    texto: str
    fonte: str | None  # URL oficial ou None
    extra: str = ""  # palavras-chave só para busca (não aparece para o usuário)
    titulo: str = ""


def carregar_base(exercicio: int = 2027) -> list[Trecho]:
    from core.fiscal_rules.ex2027 import registro_2027

    base = [Trecho(l["id"], f'{l["titulo"]}. {l["descricao"]}', l["url"])
            for l in json.loads(LINKS.read_text(encoding="utf-8"))]
    urls = {l["id"]: l["url"] for l in json.loads(LINKS.read_text(encoding="utf-8"))}
    if FAQ.exists():
        for f in json.loads(FAQ.read_text(encoding="utf-8")):
            base.append(Trecho(f"faq-{f['id']}", f["texto"], urls.get(f.get("fonte") or ""), f.get("palavras", ""), f["titulo"]))
    if exercicio == 2027:
        for r in registro_2027().todas():
            base.append(Trecho(r.id, f"{r.descricao}: {r.status.value.replace('_', ' ').lower()}. "
                                     "Valores só após publicação oficial da Receita Federal.", None))
    return base


class Indice:
    def __init__(self, trechos: list[Trecho]) -> None:
        self.trechos = trechos
        self._tf = [Counter(_tokens(t.titulo + " " + t.texto + " " + t.extra)) for t in trechos]
        self._ti = [set(_tokens(t.titulo + " " + t.extra)) for t in trechos]  # título e palavras-chave pesam mais
        df: Counter[str] = Counter()
        for c in self._tf:
            df.update(c.keys())
        n = len(trechos)
        self._idf = {w: math.log((n + 1) / (d + 0.5)) + 1 for w, d in df.items()}

    def buscar(self, consulta: str, k: int = 3, minimo: float = 3.0) -> list[Trecho]:
        q = _tokens(consulta)
        pont = []
        for i, c in enumerate(self._tf):
            s = sum(self._idf[w] * (1.6 if w in self._ti[i] else 1.0) for w in set(q) if w in c)
            pont.append((s, i))
        pont.sort(reverse=True)
        return [self.trechos[i] for s, i in pont[:k] if s >= minimo]
