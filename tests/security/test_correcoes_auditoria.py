"""Correções da auditoria de segurança (senha mínima, atraso crescente, token não impresso)."""
import contextlib
import io
from pathlib import Path

from fastapi.testclient import TestClient

from app.backend import serve
from app.backend.main import MIN_SENHA_ANTIGA, MIN_SENHA_NOVA, atraso_senha, criar_app

H = {"X-Token": "t"}


def test_senha_nova_exige_minimo_de_12(tmp_path: Path) -> None:
    c = TestClient(criar_app(tmp_path / "p.db", token="t"))
    r = c.post("/perfil/desbloquear", headers=H, json={"senha": "curta-demai"})  # 11 caracteres
    assert r.status_code == 422
    assert "12" in r.json()["detail"]
    assert not (tmp_path / "p.db").exists()


def test_perfil_novo_com_12_caracteres_e_criado(tmp_path: Path) -> None:
    c = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert c.post("/perfil/desbloquear", headers=H, json={"senha": "a" * MIN_SENHA_NOVA}).status_code == 200


def test_perfil_antigo_com_8_caracteres_continua_abrindo(tmp_path: Path) -> None:
    from core.database.store import Armazenamento

    db = tmp_path / "legado.db"
    Armazenamento(db, "abcdefgh")  # perfil criado antes da mudança, com 8 caracteres
    c = TestClient(criar_app(db, token="t"))
    assert c.post("/perfil/desbloquear", headers=H, json={"senha": "abcdefgh"}).status_code == 200
    assert MIN_SENHA_ANTIGA == 8


def test_atraso_cresce_e_tem_teto() -> None:
    assert [atraso_senha(n) for n in (1, 2, 3, 4)] == [1.0, 2.0, 4.0, 8.0]
    assert atraso_senha(50) == 60.0


def test_token_nao_e_impresso(monkeypatch) -> None:
    monkeypatch.delenv("IRFACIL_TOKEN", raising=False)
    saida = io.StringIO()
    # Impede o servidor de subir de verdade: só queremos o trecho que decide o token.
    monkeypatch.setattr(serve.uvicorn, "run", lambda *a, **k: None)
    monkeypatch.setattr(serve, "caminho_perfil", lambda: Path("/nao-existe/perfil.db"))
    with contextlib.redirect_stdout(saida):
        import runpy
        runpy.run_path(serve.__file__, run_name="__main__")
    assert "IRFACIL_TOKEN=" not in saida.getvalue()
