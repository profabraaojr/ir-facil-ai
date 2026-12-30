import pytest
from fastapi.testclient import TestClient

from app.backend.main import criar_app

H = {"X-Token": "t"}


class Falso:
    nome, externo = "f", False

    def gerar(self, s, u):
        return "Veja https://www.gov.br/pt-br/servicos/declarar-meu-imposto-de-renda e https://golpe.example"


@pytest.fixture
def c(tmp_path):
    return TestClient(criar_app(tmp_path / "x.db", "senha-sintetica", token="t", llm=Falso()))


def test_assistente_sanitiza(c):
    r = c.post("/assistente", headers=H, json={"texto": "como declarar meu imposto de renda"}).json()
    assert r["usou_ia"] and "golpe.example" not in r["resposta"] and r["fontes"]


def test_assistente_recusa_fora_do_escopo(c):
    r = c.post("/assistente", headers=H, json={"texto": "melhor time de futebol"}).json()
    assert not r["usou_ia"] and "prefiro não" in r["resposta"]


def test_guias(c):
    assert "informe_rendimentos" in c.get("/guias", headers=H).json()


def test_tutor_exige_autorizacao_e_cruza_com_entrevista(c):
    corpo = {"titulo": "", "textos": ["Rendimentos Tributáveis Recebidos de Pessoa Jurídica"]}
    assert c.post("/tutor/orientar-texto", headers=H, json=corpo).status_code == 403
    c.post("/tutor/autorizar", headers=H)
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "trabalho_clt", "valor": True})
    o = c.post("/tutor/orientar-texto", headers=H, json=corpo).json()
    assert "Ainda não há documento confirmado" in o["proximo_passo"]
    assert len(c.get("/tutor/historico", headers=H).json()) == 1
    c.post("/tutor/revogar", headers=H)
    assert c.post("/tutor/orientar-texto", headers=H, json=corpo).status_code == 403
