"""Orientações para obter documentos. Só apontam para fontes oficiais verificadas (links.json)."""
from __future__ import annotations

import json

from .rag import LINKS

GUIAS = {
    "informe_rendimentos": ("Informe de rendimentos da empresa",
        "Peça ao RH/financeiro da empresa o 'comprovante de rendimentos pagos'. A empresa é quem emite.",
        ["meu_imposto_de_renda"]),
    "aposentadoria": ("Informe de rendimentos do INSS",
        "O informe do INSS costuma estar disponível no Meu INSS.", ["meu_inss"]),
    "informe_bancario": ("Informe de rendimentos do banco/corretora",
        "Procure no aplicativo ou site do seu banco/corretora a área de 'informe de rendimentos'.", []),
    "programa_oficial": ("Programa oficial de declaração",
        "Veja a página oficial de serviço para saber como declarar e obter o programa.", ["declarar_ir"]),
    "ecac": ("Acesso ao e-CAC", "O atendimento virtual da Receita dá acesso ao e-CAC.", ["atendimento_virtual"]),
    "pendencias": ("Pendências fiscais / malha fiscal",
        "Consulte a página oficial de malha fiscal e o Meu Imposto de Renda.", ["malha_fiscal", "consultar_meu_ir"]),
    "restituicao": ("Restituição", "Consulte a situação na página oficial.", ["restituicao"]),
    "golpes": ("Cuidado com golpes", "A Receita publica alertas sobre golpes; desconfie de links recebidos por mensagem.",
               ["e_golpe"]),
}


def obter(chave: str) -> dict:
    titulo, texto, ids = GUIAS[chave]
    links = {l["id"]: l for l in json.loads(LINKS.read_text(encoding="utf-8"))}
    return {"titulo": titulo, "texto": texto, "links": [links[i] for i in ids if i in links]}


def todos() -> dict[str, dict]:
    return {k: obter(k) for k in GUIAS}
