import os
from pathlib import Path

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.backend.main import criar_app
from core.document_processing.extract import pasta_permitida_para_autorizar

H = {"X-Token": "t"}


@pytest.fixture
def app(tmp_path):
    return criar_app(tmp_path / "x.db", "senha-sintetica", token="t")


def test_toda_rota_exige_token(app):
    c = TestClient(app)
    for r in app.routes:
        if isinstance(r, APIRoute):
            m = next(iter(r.methods - {"HEAD", "OPTIONS"}))
            assert c.request(m, r.path, json={}).status_code == 401, r.path
            assert c.request(m, r.path, json={}, headers={"X-Token": "errado"}).status_code == 401


def test_cors_sem_curinga_e_sem_origem_estranha(app):
    c = TestClient(app)
    r = c.options("/status", headers={"Origin": "https://site-malicioso.example",
                                      "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in r.headers


def test_docs_openapi_desligados(app):
    c = TestClient(app)
    assert c.get("/docs").status_code == 404 and c.get("/openapi.json", headers=H).status_code in (200, 404)


def test_nao_autoriza_raiz_nem_sistema(tmp_path):
    assert not pasta_permitida_para_autorizar(Path(os.path.abspath(os.sep)))
    assert not pasta_permitida_para_autorizar(Path(os.environ.get("WINDIR", "C:/Windows")))
    assert not pasta_permitida_para_autorizar(Path.home())
    assert pasta_permitida_para_autorizar(tmp_path)


def test_endpoint_recusa_raiz(app):
    c = TestClient(app)
    c.post("/perfil/desbloquear", headers=H, json={"senha": "senha-longa-1"})
    c.post("/consentimento", headers=H, json={"tipo": "dados_sensiveis"})
    assert c.post("/pastas", headers=H, json={"caminho": "C:\\"}).status_code == 422


def test_symlink_para_fora_nao_passa(app, tmp_path):
    c = TestClient(app)
    c.post("/perfil/desbloquear", headers=H, json={"senha": "senha-longa-1"})
    c.post("/consentimento", headers=H, json={"tipo": "dados_sensiveis"})
    ok, fora = tmp_path / "ok", tmp_path / "fora"
    ok.mkdir(); fora.mkdir()
    (fora / "s.pdf").write_bytes(b"%PDF")
    try:
        os.symlink(fora / "s.pdf", ok / "link.pdf")
    except OSError:
        pytest.skip("sem privilégio para symlink")
    c.post("/pastas", headers=H, json={"caminho": str(ok)})
    assert c.post("/documentos/analisar", headers=H, json={"caminho": str(ok / "link.pdf")}).status_code == 403


def test_erros_nao_vazam_caminho_nem_stack(app, tmp_path):
    c = TestClient(app)
    c.post("/perfil/desbloquear", headers=H, json={"senha": "senha-longa-1"})
    c.post("/consentimento", headers=H, json={"tipo": "dados_sensiveis"})
    (tmp_path / "ruim.pdf").write_bytes(b"isto nao e pdf")
    c.post("/pastas", headers=H, json={"caminho": str(tmp_path)})
    r = c.post("/documentos/analisar", headers=H, json={"caminho": str(tmp_path / "ruim.pdf")})
    assert r.status_code == 422 and str(tmp_path) not in r.text and "Traceback" not in r.text


def test_nenhum_codigo_executa_comando_de_documento():
    import inspect

    import core.document_processing.extract as e
    fonte = inspect.getsource(e)
    assert "subprocess" not in fonte and "os.system" not in fonte and "eval(" not in fonte
