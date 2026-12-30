from agents.auditor.audit import AVISO_FINAL, Nivel, auditar


def doc(tipo, conf=True, ano=2026, confianca=1.0):
    return {"arquivo": "a.pdf", "confirmado": conf,
            "dados": {"tipo": tipo, "ano_calendario": ano, "confianca": confianca}}


def niveis(itens):
    return {i.nivel for i in itens}


def test_rendimento_sem_documento_e_vermelho():
    r = auditar({"trabalho_clt": True}, [])
    assert any(i.nivel == Nivel.VERMELHO and i.campo == "trabalho_clt" for i in r)


def test_documento_confirmado_e_verde():
    r = auditar({"trabalho_clt": True}, [doc("informe_rendimentos")])
    assert any(i.nivel == Nivel.VERDE and i.campo == "trabalho_clt" for i in r)


def test_nao_confirmado_e_amarelo():
    r = auditar({"investimentos": True}, [doc("informe_bancario", conf=False)])
    assert any(i.nivel == Nivel.AMARELO and i.campo == "investimentos" for i in r)


def test_ano_errado_e_baixa_confianca():
    r = auditar({}, [doc("informe_rendimentos", ano=2024, confianca=0.2)])
    assert len([i for i in r if i.nivel == Nivel.AMARELO]) == 2


def test_menos_informes_que_empresas():
    r = auditar({"trabalho_clt": True, "trabalho_clt_n_empresas": 2}, [doc("informe_rendimentos")])
    assert any(i.problema == "Menos informes que empresas" for i in r)


def test_nao_exige_doc_se_respondeu_nao():
    r = auditar({"trabalho_clt": False}, [])
    assert not any(i.campo == "trabalho_clt" for i in r)


def test_aviso_nao_promete_ausencia_de_risco():
    assert "não garante" in AVISO_FINAL
