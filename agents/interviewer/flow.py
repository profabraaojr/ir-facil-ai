"""Entrevista condicional guiada por dados. Linguagem simples; cada pergunta diz o porquê e o documento."""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field

Resp = dict[str, object]


@dataclass(frozen=True)
class Pergunta:
    id: str
    texto: str
    porque: str
    documento: str | None = None
    tipo: str = "sim_nao"  # sim_nao | numero | texto
    se: Callable[[Resp], bool] = field(default=lambda r: True)


def _sim(chave: str) -> Callable[[Resp], bool]:
    return lambda r: r.get(chave) is True


PERGUNTAS: list[Pergunta] = [
    Pergunta("trabalho_clt", "Você trabalhou com carteira assinada em 2026?",
             "Salários de empresa entram na declaração.",
             "Informe de rendimentos da empresa"),
    Pergunta("trabalho_clt_n_empresas", "Em quantas empresas você trabalhou?",
             "Cada empresa fornece um informe próprio.", "Um informe por empresa", "numero",
             _sim("trabalho_clt")),
    Pergunta("autonomo", "Você prestou serviços por conta própria (autônomo/MEI/freelancer)?",
             "Esses ganhos têm regras e documentos diferentes.", "Recibos ou notas emitidas"),
    Pergunta("aposentadoria", "Você recebeu aposentadoria ou pensão?",
             "O INSS ou outro órgão emite um informe específico.", "Informe de rendimentos do INSS"),
    Pergunta("aluguel_recebido", "Você tem imóvel alugado para outra pessoa?",
             "Aluguel recebido é rendimento.", "Contrato e comprovantes de aluguel"),
    Pergunta("aluguel_valor_mensal", "Quanto você recebeu de aluguel por mês, em média (R$)?",
             "Para conferir com os comprovantes.", "Recibos de aluguel", "numero",
             _sim("aluguel_recebido")),
    Pergunta("investimentos", "Você tem investimentos (poupança, CDB, ações, fundos)?",
             "Bancos e corretoras enviam informes de rendimentos e posição.",
             "Informe do banco/corretora"),
    Pergunta("dependentes", "Você tem dependentes (filhos, cônjuge, pais)?",
             "Dependentes podem afetar deduções e exigem CPF.", "Documentos dos dependentes"),
    Pergunta("despesas_medicas", "Você teve gastos com saúde (consultas, exames, plano)?",
             "Podem ser informados na declaração.", "Recibos e informe do plano de saúde"),
    Pergunta("despesas_educacao", "Você pagou escola, faculdade ou curso para você ou dependentes?",
             "Gastos de instrução entram na declaração.", "Boletos e informe da instituição"),
    Pergunta("previdencia", "Você contribui para previdência privada (PGBL/VGBL)?",
             "Gera informe com valores pagos.", "Informe da previdência"),
    Pergunta("imovel_veiculo", "Você tem imóveis ou veículos em seu nome?",
             "Bens precisam ser informados.", "Escritura/matrícula, documento do veículo"),
    Pergunta("venda_bens", "Você vendeu ou comprou imóvel ou veículo em 2026?",
             "Vendas podem gerar imposto sobre ganho.", "Contrato de compra/venda"),
    Pergunta("exterior", "Você recebeu dinheiro ou tem bens fora do Brasil?",
             "Há regras específicas para o exterior.", "Extratos do exterior"),
    Pergunta("atividade_rural", "Você teve atividade rural?",
             "Atividade rural tem apuração própria.", "Livro caixa e notas"),
]
_POR_ID = {p.id: p for p in PERGUNTAS}


def proxima(respostas: Resp) -> Pergunta | None:
    for p in PERGUNTAS:
        if p.id not in respostas and p.se(respostas):
            return p
    return None


def progresso(respostas: Resp) -> tuple[int, int]:
    aplicaveis = [p for p in PERGUNTAS if p.se(respostas)]
    return sum(p.id in respostas for p in aplicaveis), len(aplicaveis)


def validar(pergunta_id: str, valor: object) -> object:
    p = _POR_ID[pergunta_id]
    if p.tipo == "sim_nao" and isinstance(valor, bool):
        return valor
    if p.tipo == "numero" and isinstance(valor, int | float) and not isinstance(valor, bool) and valor >= 0:
        return valor
    if p.tipo == "texto" and isinstance(valor, str):
        return valor
    raise ValueError(f"resposta inválida para {pergunta_id}")
