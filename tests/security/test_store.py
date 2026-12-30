import pytest

from core.database.store import Armazenamento, SenhaIncorreta


def test_dado_cifrado_em_repouso(tmp_path):
    p = tmp_path / "a.db"
    a = Armazenamento(p, "s1")
    a.gravar(2027, "salario", 12345.67, agente="teste", origem="sintetico")
    a.con.close()
    assert b"12345" not in p.read_bytes()


def test_senha_errada(tmp_path):
    p = tmp_path / "a.db"
    Armazenamento(p, "s1").con.close()
    with pytest.raises(SenhaIncorreta):
        Armazenamento(p, "outra")


def test_trilha_sem_valores(tmp_path):
    a = Armazenamento(tmp_path / "a.db", "s1")
    a.gravar(2027, "salario", 99999, agente="organizador", origem="x")
    assert all("99999" not in str(t) for t in a.trilha())
    assert a.trilha()[0][1:] == ("organizador", "gravar", "salario")


def test_roundtrip(tmp_path):
    a = Armazenamento(tmp_path / "a.db", "s1")
    a.gravar(2027, "k", {"a": 1}, agente="t", origem="o")
    assert a.ler_tudo(2027) == {"k": {"a": 1}}
