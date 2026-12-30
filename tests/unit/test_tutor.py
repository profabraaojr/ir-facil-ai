import pytest

from agents.screen_tutor.tutor import ConsentimentoNegado, Tutor


def tutor():
    t = Tutor()
    t.autorizar()
    return t


def test_sem_autorizacao_nao_orienta():
    with pytest.raises(ConsentimentoNegado):
        Tutor().orientar_textos("x", [], {}, set())


def test_reconhece_ficha_e_cobra_documento():
    o = tutor().orientar_textos("Programa IRPF", ["Rendimentos Tributáveis Recebidos de Pessoa Jurídica"],
                                {"trabalho_clt": True}, set())
    assert "Pessoa Jurídica" in o.mensagem and "Ainda não há documento confirmado" in o.proximo_passo


def test_documento_confirmado_pede_comparacao():
    o = tutor().orientar_textos("", ["Rendimentos Tributáveis Recebidos de Pessoa Jurídica"],
                                {"trabalho_clt": True}, {"informe_rendimentos"})
    assert "compare" in o.proximo_passo


def test_ficha_que_nao_se_aplica():
    o = tutor().orientar_textos("", ["Dependentes"], {"dependentes": False}, set())
    assert "não se aplica" in o.proximo_passo


def test_detecta_erro_na_tela():
    o = tutor().orientar_textos("", ["Bens e Direitos", "Campo obrigatório não preenchido"], {}, set())
    assert o.erros_na_tela and "erro" in o.proximo_passo


def test_login_captcha_e_bloqueado():
    t = tutor()
    o = t.orientar_textos("gov.br", ["Digite sua senha", "Não sou um robô CAPTCHA"], {}, set())
    assert o.bloqueada and o.ficha is None and len(t.historico) == 1


def test_revogar():
    t = tutor()
    t.revogar()
    with pytest.raises(ConsentimentoNegado):
        t.orientar_textos("", [], {}, set())


def test_tutor_nao_tem_metodos_de_acao():
    assert not any(n in dir(Tutor) for n in ("clicar", "digitar", "preencher", "enviar", "transmitir"))
