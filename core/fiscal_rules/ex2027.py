"""Regras do exercício 2027 (ano-calendário 2026).

Verificação em 2026-12-30: a instrução normativa anual da Receita Federal para o
IRPF 2027 ainda não foi publicada. Nenhum valor numérico é ativado até haver texto oficial.
Fontes a conferir: https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda
"""
from datetime import date

from .models import Regra, StatusValidacao
from .registry import RegistroRegras

_VERIF = date(2026, 12, 30)


def _pendente(sufixo: str, desc: str) -> Regra:
    return Regra(
        id=f"IRPF-2027-{sufixo}", exercicio=2027, ano_calendario=2026, descricao=desc,
        data_ultima_verificacao=_VERIF, status=StatusValidacao.PENDENTE_CONFIRMACAO,
    )


REGRAS_2027 = [
    _pendente("PRAZO_ENTREGA", "Prazo de entrega: datas de início e fim do envio da declaração"),
    _pendente("OBRIGATORIEDADE", "Critérios de obrigatoriedade de declarar"),
    _pendente("TABELA_PROGRESSIVA", "Tabela progressiva e redução do imposto (Lei 15.270/2025)"),
    _pendente("DEDUCAO_DEPENDENTE", "Dedução por dependente"),
    _pendente("DEDUCAO_EDUCACAO", "Limite de dedução com instrução"),
    _pendente("DEDUCAO_SIMPLIFICADA", "Desconto simplificado"),
    _pendente("MULTA_ATRASO", "Multa por atraso na entrega"),
]


def registro_2027() -> RegistroRegras:
    return RegistroRegras(2027, REGRAS_2027)
