from datetime import date

import pytest

from core.fiscal_rules.ex2027 import registro_2027
from core.fiscal_rules.models import Regra, StatusValidacao
from core.fiscal_rules.registry import RegistroRegras, RegraNaoValidada


def _r(**kw):
    base = {"id": "IRPF-2027-X", "exercicio": 2027, "ano_calendario": 2026, "descricao": "d",
                "data_ultima_verificacao": date(2026, 12, 30),
                "status": StatusValidacao.PENDENTE_CONFIRMACAO}
    return Regra(**{**base, **kw})


def test_2027_nenhuma_regra_ativa_sem_fonte_oficial():
    reg = registro_2027()
    assert len(reg.pendentes()) == len(reg.todas())
    with pytest.raises(RegraNaoValidada):
        reg.obter_validada("IRPF-2027-TABELA_PROGRESSIVA")


def test_nao_mistura_exercicios():
    with pytest.raises(ValueError):
        RegistroRegras(2026, [_r()])


def test_ano_calendario_coerente():
    with pytest.raises(ValueError):
        _r(ano_calendario=2025)


def test_validada_exige_fonte_testes_e_parametros():
    with pytest.raises(ValueError):
        _r(status=StatusValidacao.VALIDADA)


def test_pendente_nao_carrega_numeros():
    with pytest.raises(ValueError):
        _r(parametros={"limite": 1.0})


def test_validada_completa_e_aceita():
    r = _r(status=StatusValidacao.VALIDADA, fonte_oficial="https://www.gov.br/receitafederal/",
           data_publicacao=date(2027, 3, 1), testes=("t1",), parametros={"x": 1})
    assert RegistroRegras(2027, [r]).obter_validada(r.id) is r
