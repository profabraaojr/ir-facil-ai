import pytest
from fastapi.testclient import TestClient

from app.backend.main import criar_app

H = {"X-Token": "t"}


@pytest.fixture
def c(tmp_path):
    return TestClient(criar_app(tmp_path / "x.db", "senha-sintetica", token="t"))


def test_sem_token_negado(c):
    assert c.get("/status").status_code == 401


def test_entrevista_condicional(c):
    assert c.get("/entrevista/proxima", headers=H).json()["id"] == "trabalho_clt"
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "trabalho_clt", "valor": True})
    assert c.get("/entrevista/proxima", headers=H).json()["id"] == "trabalho_clt_n_empresas"
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "trabalho_clt_n_empresas", "valor": 1})
    assert c.get("/entrevista/proxima", headers=H).json()["id"] == "autonomo"


def test_nao_pergunta_o_irrelevante(c):
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "aluguel_recebido", "valor": False})
    ids = []
    for _ in range(20):
        p = c.get("/entrevista/proxima", headers=H).json()
        if p["fim"]:
            break
        ids.append(p["id"])
        v = True if p["tipo"] == "sim_nao" else 1
        c.post("/entrevista/responder", headers=H, json={"pergunta_id": p["id"], "valor": False if p["tipo"] == "sim_nao" else v})
    assert "aluguel_valor_mensal" not in ids


def test_resposta_invalida(c):
    r = c.post("/entrevista/responder", headers=H, json={"pergunta_id": "trabalho_clt", "valor": "talvez"})
    assert r.status_code == 422


def test_exclusao(c):
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "autonomo", "valor": True})
    c.delete("/declaracao", headers=H)
    assert c.get("/status", headers=H).json()["respondidas"] == 0


def test_perfil_bloqueado_ate_desbloquear(tmp_path):
    c = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert c.get("/status", headers=H).status_code == 423
    assert c.post("/perfil/desbloquear", headers=H, json={"senha": "curta"}).status_code == 422
    assert c.post("/perfil/desbloquear", headers=H, json={"senha": "senha-longa-1"}).status_code == 200
    assert c.get("/status", headers=H).status_code == 200


def test_senha_errada_no_desbloqueio(tmp_path):
    p = tmp_path / "p.db"
    TestClient(criar_app(p, token="t")).post("/perfil/desbloquear", headers=H, json={"senha": "senha-longa-1"})
    c2 = TestClient(criar_app(p, token="t"))
    assert c2.post("/perfil/desbloquear", headers=H, json={"senha": "senha-errada-2"}).status_code == 403
