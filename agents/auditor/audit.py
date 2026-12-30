"""Auditor: confronta entrevista x documentos confirmados. Não usa valores de regras pendentes."""
from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum

from agents.interviewer.flow import PERGUNTAS


class Nivel(StrEnum):
    VERDE = "VERDE"
    AMARELO = "AMARELO"
    VERMELHO = "VERMELHO"


@dataclass(frozen=True)
class Apontamento:
    nivel: Nivel
    problema: str
    motivo: str
    documento: str | None
    campo: str | None
    orientacao: str
    fonte_oficial: str | None = None


AVISO_FINAL = ("Esta conferência é uma ajuda e não garante que a declaração esteja livre de "
               "risco de fiscalização. Confira sempre com os documentos originais.")

# resposta da entrevista -> tipo de documento esperado
EXIGE_DOC = {
    "trabalho_clt": ("informe_rendimentos", "Informe de rendimentos da empresa"),
    "aposentadoria": ("informe_rendimentos", "Informe de rendimentos do INSS ou fonte pagadora"),
    "investimentos": ("informe_bancario", "Informe de rendimentos do banco/corretora"),
    "despesas_medicas": ("recibo_medico", "Recibos de despesas médicas"),
    "despesas_educacao": ("comprovante_educacao", "Comprovantes de educação"),
    "previdencia": ("previdencia", "Informe de previdência"),
}


def auditar(respostas: dict, documentos: list[dict], ano_calendario: int = 2026) -> list[Apontamento]:
    out: list[Apontamento] = []
    pend = [p for p in PERGUNTAS if p.se(respostas) and p.id not in respostas]
    for p in pend:
        out.append(Apontamento(Nivel.VERMELHO, "Pergunta sem resposta", "Informação obrigatória ausente",
                               p.documento, p.id, f"Responda: {p.texto}"))
    confirmados = [d for d in documentos if d["confirmado"]]
    for campo, (tipo, nome) in EXIGE_DOC.items():
        if respostas.get(campo) is not True:
            continue
        achados = [d for d in confirmados if d["dados"]["tipo"] == tipo]
        if achados:
            out.append(Apontamento(Nivel.VERDE, f"{nome}: encontrado e confirmado",
                                   "Documento conferido por você", achados[0]["arquivo"], campo,
                                   "Nenhuma ação necessária."))
        elif any(d["dados"]["tipo"] == tipo for d in documentos):
            out.append(Apontamento(Nivel.AMARELO, f"{nome}: falta sua confirmação",
                                   "Dados extraídos ainda não conferidos", None, campo,
                                   "Abra o documento, compare com a leitura e confirme."))
        else:
            out.append(Apontamento(Nivel.VERMELHO, f"{nome}: documento não encontrado",
                                   "Você informou essa situação, mas não há documento correspondente",
                                   None, campo, f"Localize: {nome}."))
    n = respostas.get("trabalho_clt_n_empresas")
    if respostas.get("trabalho_clt") is True and isinstance(n, int | float):
        qtd = sum(d["dados"]["tipo"] == "informe_rendimentos" for d in confirmados)
        if 0 < qtd < n:
            out.append(Apontamento(Nivel.AMARELO, "Menos informes que empresas",
                                   f"Você informou {int(n)} empresas e há {qtd} informe(s) confirmado(s)",
                                   None, "trabalho_clt_n_empresas", "Procure o informe de cada empresa."))
    for d in documentos:
        dd = d["dados"]
        if dd["ano_calendario"] not in (None, ano_calendario):
            out.append(Apontamento(Nivel.AMARELO, "Documento de outro ano", f"Ano {dd['ano_calendario']}",
                                   d["arquivo"], None, f"Use o documento do ano-calendário {ano_calendario}."))
        if dd["confianca"] < 0.6:
            out.append(Apontamento(Nivel.AMARELO, "Leitura com baixa confiança",
                                   "Pouca informação reconhecida ou OCR incerto", d["arquivo"], None,
                                   "Confira todos os campos com o original."))
    return out
