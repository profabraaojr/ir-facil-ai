import sqlite3
from typing import ClassVar

import pytest
from fastapi.testclient import TestClient

from app.backend.main import criar_app
from core.database.store import Armazenamento, ChaveRecuperacaoInvalida, SenhaIncorreta
from core.security import email_recuperacao as er
from core.security.crypto import cifrar, derivar_chave, nova_chave_recuperacao, novo_sal

H = {"X-Token": "t"}
SMTP = {"servidor": "smtp.exemplo.test", "porta": 587, "usuario": "maria@exemplo.test", "senha": "senha-de-app-sintetica"}


# ---------- armazenamento ----------
def test_recuperacao_abre_com_chave_e_troca_senha(tmp_path):
    p = tmp_path / "a.db"
    a = Armazenamento(p, "senha-antiga")
    a.gravar(2027, "salario", 4321, agente="t", origem="o")
    chave = a.configurar_recuperacao("m***@exemplo.test")
    a.con.close()

    b = Armazenamento.recuperar(p, chave.lower().replace("-", " "), "senha-nova-1")  # tolera formato
    assert b.ler_tudo(2027) == {"salario": 4321}  # dados intactos, sem recifrar
    b.con.close()

    assert Armazenamento(p, "senha-nova-1").ler_tudo(2027) == {"salario": 4321}
    with pytest.raises(SenhaIncorreta):
        Armazenamento(p, "senha-antiga")


def test_chave_errada_ou_sem_recuperacao(tmp_path):
    p = tmp_path / "a.db"
    a = Armazenamento(p, "senha-1234")
    with pytest.raises(ChaveRecuperacaoInvalida):  # nunca configurou
        Armazenamento.recuperar(p, nova_chave_recuperacao(), "outra-senha-1")
    a.configurar_recuperacao()
    with pytest.raises(ChaveRecuperacaoInvalida):
        Armazenamento.recuperar(p, nova_chave_recuperacao(), "outra-senha-1")
    with pytest.raises(ChaveRecuperacaoInvalida):
        Armazenamento.recuperar(p, "curta", "outra-senha-1")
    assert Armazenamento(p, "senha-1234")  # a senha original continua valendo


def test_nova_chave_invalida_a_anterior(tmp_path):
    p = tmp_path / "a.db"
    a = Armazenamento(p, "senha-1234")
    velha = a.configurar_recuperacao()
    nova = a.configurar_recuperacao()
    a.con.close()
    with pytest.raises(ChaveRecuperacaoInvalida):
        Armazenamento.recuperar(p, velha, "senha-nova-1")
    Armazenamento.recuperar(p, nova, "senha-nova-1").con.close()


def test_chave_nao_fica_em_claro_no_arquivo(tmp_path):
    p = tmp_path / "a.db"
    a = Armazenamento(p, "senha-1234")
    chave = a.configurar_recuperacao()
    a.con.close()
    bruto = p.read_bytes()
    assert chave.encode() not in bruto and chave.replace("-", "").encode() not in bruto


def test_perfil_antigo_migra_sem_perder_dados(tmp_path):
    """Perfil criado antes do envelope: chave dos dados = scrypt(senha, sal)."""
    p = tmp_path / "legado.db"
    a = Armazenamento(p, "x" * 8)
    a.con.close()
    # reconstrói o formato antigo à mão
    con = sqlite3.connect(p)
    sal = novo_sal()
    chave = derivar_chave("senha-legada", sal)
    con.execute("DELETE FROM meta")
    con.execute("INSERT INTO meta VALUES ('sal', ?)", (sal.hex(),))
    con.execute("INSERT INTO meta VALUES ('verif', ?)", (cifrar(chave, "ok"),))
    con.execute("INSERT INTO respostas VALUES (2027,'k',?,'o','2026-01-01')", (cifrar(chave, "123"),))
    con.commit()
    con.close()

    a = Armazenamento(p, "senha-legada")
    assert a.ler_tudo(2027) == {"k": 123}
    rec = a.configurar_recuperacao()
    a.con.close()
    assert Armazenamento(p, "senha-legada").ler_tudo(2027) == {"k": 123}  # já migrado
    with pytest.raises(SenhaIncorreta):
        Armazenamento(p, "errada-1234")
    Armazenamento.recuperar(p, rec, "senha-nova-1").con.close()
    assert Armazenamento(p, "senha-nova-1").ler_tudo(2027) == {"k": 123}


def test_info_recuperacao_sem_senha(tmp_path):
    p = tmp_path / "a.db"
    assert Armazenamento.info_recuperacao(p) == {"ativa": False, "email": None}
    a = Armazenamento(p, "senha-1234")
    assert Armazenamento.info_recuperacao(p)["ativa"] is False
    a.configurar_recuperacao("m***@exemplo.test")
    assert Armazenamento.info_recuperacao(p) == {"ativa": True, "email": "m***@exemplo.test"}


# ---------- e-mail ----------
class FakeSMTP:
    enviados: ClassVar[list] = []
    falhar_login = False

    def __init__(self, host, port, timeout=None, context=None):
        self.host, self.port, self.tls = host, port, False

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def starttls(self, context=None):
        self.tls = True

    def login(self, u, s):
        if FakeSMTP.falhar_login:
            import smtplib
            raise smtplib.SMTPAuthenticationError(535, b"x")
        assert self.tls or self.port == 465  # nunca autentica nem envia sem TLS

    def send_message(self, msg):
        assert self.tls or self.port == 465
        FakeSMTP.enviados.append(msg)


@pytest.fixture
def smtp_falso(monkeypatch):
    FakeSMTP.enviados, FakeSMTP.falhar_login = [], False
    monkeypatch.setattr(er.smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(er.smtplib, "SMTP_SSL", FakeSMTP)
    return FakeSMTP


def test_validacao_e_mascara():
    assert er.email_valido("maria.silva@gmail.com") and not er.email_valido("maria@") and not er.email_valido("a b@c.com")
    assert er.mascarar_email("maria.silva@gmail.com") == "m***@gmail.com"


def test_envio_usa_tls_e_inclui_a_chave(smtp_falso):
    chave = nova_chave_recuperacao()
    er.enviar_chave(er.ConfigSmtp.de_dict(SMTP), "maria@exemplo.test", chave)
    msg = smtp_falso.enviados[0]
    assert chave in msg.get_content() and msg["To"] == "maria@exemplo.test"


def test_erro_de_envio_nao_vaza_senha(smtp_falso):
    smtp_falso.falhar_login = True
    with pytest.raises(er.ErroEnvio) as e:
        er.enviar_chave(er.ConfigSmtp.de_dict(SMTP), "maria@exemplo.test", nova_chave_recuperacao())
    assert SMTP["senha"] not in str(e.value)


# ---------- API ----------
def novo_cliente(tmp_path):
    return TestClient(criar_app(tmp_path / "p.db", "senha-sintetica", token="t"))


def test_api_fluxo_completo(tmp_path, smtp_falso):
    c = novo_cliente(tmp_path)
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "autonomo", "valor": True})
    assert c.get("/perfil", headers=H).json()["recuperacao"] is False

    r = c.post("/recuperacao/configurar", headers=H, json={"email": "maria@exemplo.test", "smtp": SMTP})
    assert r.status_code == 200
    d = r.json()
    assert d["enviado"] is True and d["email"] == "m***@exemplo.test" and len(smtp_falso.enviados) == 1
    assert d["chave"] in smtp_falso.enviados[0].get_content()
    assert "senha-de-app" not in r.text

    # reinicia o app (perfil bloqueado): a tela de bloqueio já sabe que há recuperação
    c2 = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert c2.get("/perfil", headers=H).json() == {"existe": True, "desbloqueado": False,
                                                    "recuperacao": True, "email_recuperacao": "m***@exemplo.test"}
    assert c2.get("/status", headers=H).status_code == 423

    ruim = c2.post("/perfil/recuperar", headers=H, json={"chave": nova_chave_recuperacao(), "nova_senha": "senha-nova-12"})
    assert ruim.status_code == 403 and c2.get("/status", headers=H).status_code == 423
    assert c2.post("/perfil/recuperar", headers=H, json={"chave": d["chave"], "nova_senha": "curta"}).status_code == 422

    ok = c2.post("/perfil/recuperar", headers=H, json={"chave": d["chave"], "nova_senha": "senha-nova-12"})
    assert ok.status_code == 200
    nova = ok.json()
    assert nova["chave"] != d["chave"] and nova["enviado"] is True and len(smtp_falso.enviados) == 2
    assert c2.get("/status", headers=H).json()["respondidas"] == 1  # dados preservados

    # chave usada não vale mais; a nova senha vale; a antiga não
    c3 = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert c3.post("/perfil/recuperar", headers=H, json={"chave": d["chave"], "nova_senha": "outra-senha-1"}).status_code == 403
    assert c3.post("/perfil/desbloquear", headers=H, json={"senha": "senha-sintetica"}).status_code == 403
    assert c3.post("/perfil/desbloquear", headers=H, json={"senha": "senha-nova-12"}).status_code == 200


def test_api_envio_falho_ainda_devolve_a_chave(tmp_path, smtp_falso):
    smtp_falso.falhar_login = True
    r = novo_cliente(tmp_path).post("/recuperacao/configurar", headers=H, json={"email": "maria@exemplo.test", "smtp": SMTP})
    d = r.json()
    assert r.status_code == 200 and d["enviado"] is False and d["erro"] and d["chave"]
    assert SMTP["senha"] not in r.text


def test_api_sem_smtp_so_mostra_a_chave(tmp_path):
    d = novo_cliente(tmp_path).post("/recuperacao/configurar", headers=H, json={"email": "maria@exemplo.test"}).json()
    assert d["enviado"] is False and d["erro"] is None and d["smtp_configurado"] is False and d["chave"]


def test_api_validacoes_e_auth(tmp_path):
    c = novo_cliente(tmp_path)
    assert c.post("/recuperacao/configurar", json={"email": "a@b.co"}).status_code == 401
    assert c.post("/recuperacao/configurar", headers=H, json={"email": "invalido"}).status_code == 422
    assert c.post("/recuperacao/configurar", headers=H, json={"email": "a@b.co", "smtp": {**SMTP, "porta": 0}}).status_code == 422
    assert c.post("/perfil/recuperar", json={"chave": "x", "nova_senha": "12345678"}).status_code == 401
    bloqueado = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert bloqueado.post("/recuperacao/configurar", headers=H, json={"email": "a@b.co"}).status_code == 423


def test_smtp_cifrado_no_arquivo(tmp_path, smtp_falso):
    c = novo_cliente(tmp_path)
    c.post("/recuperacao/configurar", headers=H, json={"email": "maria@exemplo.test", "smtp": SMTP})
    bruto = (tmp_path / "p.db").read_bytes()
    assert b"senha-de-app-sintetica" not in bruto and b"smtp.exemplo.test" not in bruto


# ---------- redefinir tudo ----------
def test_redefinir_exige_confirmacao_e_auth(tmp_path):
    c = novo_cliente(tmp_path)
    assert c.post("/perfil/redefinir", json={"confirmacao": "APAGAR"}).status_code == 401
    assert c.post("/perfil/redefinir", headers=H, json={"confirmacao": "talvez"}).status_code == 422
    assert (tmp_path / "p.db").exists()


def test_redefinir_com_perfil_bloqueado_e_recomecar(tmp_path):
    a = Armazenamento(tmp_path / "p.db", "senha-sintetica")
    a.gravar(2027, "autonomo", True, agente="t", origem="o")
    a.configurar_recuperacao("m***@exemplo.test")
    a.con.close()
    bloqueado = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert bloqueado.get("/status", headers=H).status_code == 423
    assert bloqueado.post("/perfil/redefinir", headers=H, json={"confirmacao": " apagar "}).status_code == 200
    assert not (tmp_path / "p.db").exists()
    assert bloqueado.get("/perfil", headers=H).json() == {"existe": False, "desbloqueado": False,
                                                           "recuperacao": False, "email_recuperacao": None}
    # recomeça do zero com outra senha; nada do perfil antigo sobrou
    assert bloqueado.post("/perfil/desbloquear", headers=H, json={"senha": "outra-senha-99"}).status_code == 200
    assert bloqueado.get("/status", headers=H).json()["respondidas"] == 0


def test_redefinir_com_perfil_aberto(tmp_path):
    c = novo_cliente(tmp_path)
    assert c.post("/perfil/redefinir", headers=H, json={"confirmacao": "APAGAR"}).status_code == 200
    assert c.get("/status", headers=H).status_code == 423
    assert not (tmp_path / "p.db").exists()


def test_redefinir_avisa_se_arquivo_em_uso(tmp_path):
    a = Armazenamento(tmp_path / "p.db", "senha-sintetica")  # outro processo segurando o arquivo
    c = TestClient(criar_app(tmp_path / "p.db", token="t"))
    assert c.post("/perfil/redefinir", headers=H, json={"confirmacao": "APAGAR"}).status_code == 409
    a.con.close()


# ---------- consentimento, exportação e textos legais ----------
def test_consentimento_registra_versao_e_exige_auth(tmp_path):
    c = novo_cliente(tmp_path)
    assert c.get("/consentimento", headers=H).json() == {"termos": False, "dados_sensiveis": False, "versao": "2026-12-30"}
    assert c.post("/consentimento", json={"tipo": "termos"}).status_code == 401
    assert c.post("/consentimento", headers=H, json={"tipo": "outro"}).status_code == 422
    assert c.post("/consentimento", headers=H, json={"tipo": "termos"}).json()["termos"] is True
    assert c.get("/consentimento", headers=H).json()["dados_sensiveis"] is False
    # persiste no perfil e vale só para a versão atual dos textos
    c2 = TestClient(criar_app(tmp_path / "p.db", token="t"))
    c2.post("/perfil/desbloquear", headers=H, json={"senha": "senha-sintetica"})
    assert c2.get("/consentimento", headers=H).json()["termos"] is True


def test_documentos_exigem_consentimento_para_dados_sensiveis(tmp_path):
    c = novo_cliente(tmp_path)
    c.post("/pastas", headers=H, json={"caminho": str(tmp_path)})
    r = c.post("/documentos/analisar", headers=H, json={"caminho": str(tmp_path / "x.pdf")})
    assert r.status_code == 428
    c.post("/consentimento", headers=H, json={"tipo": "dados_sensiveis"})
    assert c.post("/documentos/analisar", headers=H, json={"caminho": str(tmp_path / "x.pdf")}).status_code in (403, 422)


def test_exportar_nao_vaza_segredos(tmp_path, smtp_falso):
    c = novo_cliente(tmp_path)
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "autonomo", "valor": True})
    c.post("/recuperacao/configurar", headers=H, json={"email": "maria@exemplo.test", "smtp": SMTP})
    r = c.get("/exportar", headers=H)
    d = r.json()
    assert d["respostas"] == {"autonomo": True} and d["trilha"] and "exportado_em" in d
    assert "smtp" not in d["configuracoes"] and "senha-de-app-sintetica" not in r.text and "senha-sintetica" not in r.text
    assert c.get("/exportar").status_code == 401
    assert TestClient(criar_app(tmp_path / "b.db", token="t")).get("/exportar", headers=H).status_code == 423


def test_juridico_entrega_os_textos():
    c = TestClient(criar_app(__import__("pathlib").Path(__import__("tempfile").mkdtemp()) / "j.db", "senha-sintetica", token="t"))
    d = c.get("/juridico", headers=H).json()
    assert "Política de Privacidade" in d["privacidade"] and "Termos de Uso" in d["termos"] and d["versao"] == "2026-12-30"
