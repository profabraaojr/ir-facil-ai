import base64
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

import core.document_processing.ocr as ocr_mod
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


# ---------- print anexado ----------




def _png(texto: str = "x", tam=(300, 120)) -> str:
    im = Image.new("RGB", tam, "white")
    ImageDraw.Draw(im).text((10, 40), texto, fill="black")
    b = BytesIO()
    im.save(b, "PNG")
    return base64.b64encode(b.getvalue()).decode()


def _caixas(texto: str):
    return [{"texto": p, "x": 1, "y": 1, "w": 5, "h": 5} for p in texto.split()]


def test_print_anexado_funciona_sem_autorizar_leitura_de_tela(c, monkeypatch):
    monkeypatch.setattr(ocr_mod, "ocr_palavras", lambda *_a, **_k: _caixas("Rendimentos Tributáveis Recebidos de Pessoa Jurídica"))
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "trabalho_clt", "valor": True})
    r = c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": "data:image/png;base64," + _png()})
    assert r.status_code == 200
    o = r.json()
    assert o["ficha"] == "Rendimentos Tributáveis Recebidos de Pessoa Jurídica" and o["fonte"] == "print"
    assert "Ainda não há documento confirmado" in o["proximo_passo"]
    assert len(c.get("/tutor/historico", headers=H).json()) == 1


def test_print_de_login_e_bloqueado(c, monkeypatch):
    monkeypatch.setattr(ocr_mod, "ocr_palavras", lambda *_a, **_k: _caixas("Entrar com gov.br digite sua senha"))
    o = c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": _png()}).json()
    assert o["bloqueada"] is True and o["ficha"] is None


def test_print_destaca_erro(c, monkeypatch):
    monkeypatch.setattr(ocr_mod, "ocr_palavras", lambda *_a, **_k: [
        {"texto": "Dependentes", "x": 1, "y": 1, "w": 5, "h": 5}, {"texto": "obrigatorio", "x": 10, "y": 20, "w": 30, "h": 8}])
    o = c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": _png()}).json()
    assert o["destaque"] == {"x": 10, "y": 20, "w": 30, "h": 8}
    assert o["erros_na_tela"] == ["obrigatorio"]  # só a linha do erro, não a tela inteira


def test_print_invalido_e_rejeitado(c, monkeypatch):
    monkeypatch.setattr(ocr_mod, "ocr_palavras", lambda *_a, **_k: [])
    def post(b64):
        return c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": b64})

    assert post(base64.b64encode(b"isto nao e imagem").decode()).status_code == 422
    assert post("%%%nao-e-base64%%%").status_code == 422
    assert post("").status_code == 422
    gif = BytesIO()
    Image.new("RGB", (10, 10)).save(gif, "GIF")
    assert post(base64.b64encode(gif.getvalue()).decode()).status_code == 422  # formato não aceito


def test_print_gigante_em_pixels_e_rejeitado(c, monkeypatch):
    monkeypatch.setattr(ocr_mod, "ocr_palavras", lambda *_a, **_k: [])
    from agents.screen_tutor import tutor as t
    monkeypatch.setattr(t, "LIMITE_PIXELS", 100)
    assert c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": _png()}).status_code == 422


def test_print_sem_tesseract_da_erro_claro(c, monkeypatch):
    def falha(*_a, **_k):
        raise RuntimeError("Tesseract não encontrado")
    monkeypatch.setattr(ocr_mod, "ocr_palavras", falha)
    r = c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": _png()})
    assert r.status_code == 503 and "Tesseract" in r.json()["detail"]


def test_print_exige_perfil_desbloqueado_e_token(tmp_path):
    bloqueado = TestClient(criar_app(tmp_path / "b.db", token="t"))
    assert bloqueado.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": _png()}).status_code == 423
    assert bloqueado.post("/tutor/orientar-imagem", json={"imagem_base64": _png()}).status_code == 401


def test_print_ocr_real(c):
    """Usa o Tesseract de verdade (excluído no CI por conter 'ocr' no nome)."""
    im = Image.new("RGB", (900, 140), "white")
    try:
        fonte = ImageFont.truetype("arial.ttf", 44)
    except OSError:
        pytest.skip("fonte indisponível")
    ImageDraw.Draw(im).text((20, 40), "Pagamentos Efetuados", fill="black", font=fonte)
    b = BytesIO()
    im.save(b, "PNG")
    r = c.post("/tutor/orientar-imagem", headers=H, json={"imagem_base64": base64.b64encode(b.getvalue()).decode()})
    if r.status_code == 503:
        pytest.skip("Tesseract/por indisponível")
    assert r.json()["ficha"] == "Pagamentos Efetuados"


# ---------- chatbot de dúvidas ----------
class Eco:
    nome, externo = "eco", False

    def __init__(self, saida="ok"):
        self.saida, self.sistema, self.usuario = saida, None, None

    def gerar(self, s, u):
        self.sistema, self.usuario = s, u
        return self.saida


def _msg(texto, papel="usuario"):
    return {"papel": papel, "texto": texto}


def test_chat_modo_simples_responde_da_base(tmp_path):
    c = TestClient(criar_app(tmp_path / "x.db", "senha-sintetica", token="t", llm=False))  # False: não usar o Ollama real
    r = c.post("/chat", headers=H, json={"mensagens": [_msg("o que é malha fina?")]}).json()
    assert "Malha fina" in r["resposta"] and not r["usou_ia"] and r["sugestoes"]
    assert r["fontes"] and r["fontes"][0].startswith("https://www.gov.br/")


def test_chat_sabe_o_proximo_passo_e_as_pendencias(c):
    r = c.post("/chat", headers=H, json={"mensagens": [_msg("o que eu faço agora?")]}).json()
    assert "carteira assinada" in r["resposta"]  # próxima pergunta da entrevista
    c.post("/entrevista/responder", headers=H, json={"pergunta_id": "trabalho_clt", "valor": False})
    p = c.post("/chat", headers=H, json={"mensagens": [_msg("quais são as minhas pendências?")]}).json()
    assert "•" in p["resposta"]


def test_chat_com_ia_recebe_estado_e_historico_sem_cpf(tmp_path):
    ia = Eco("Veja https://www.gov.br/pt-br/servicos/declarar-meu-imposto-de-renda e https://golpe.example")
    c = TestClient(criar_app(tmp_path / "x.db", "senha-sintetica", token="t", llm=ia))
    msgs = [_msg("posso deduzir dentista?"), _msg("Sim, em geral na declaração completa.", "assistente"),
            _msg("e para meu dependente com cpf 123.456.789-09?")]
    r = c.post("/chat", headers=H, json={"mensagens": msgs}).json()
    assert r["usou_ia"] and "golpe.example" not in r["resposta"] and "gov.br" in r["resposta"]
    assert "123.456.789-09" not in ia.usuario and "[CPF]" in ia.usuario
    assert "Perguntas respondidas" in ia.usuario and "dentista" in ia.usuario
    assert "2027 AINDA NÃO FORAM PUBLICADOS" in ia.sistema


def test_chat_recusa_fora_de_escopo_sem_chamar_modelo(tmp_path):
    ia = Eco()
    c = TestClient(criar_app(tmp_path / "x.db", "senha-sintetica", token="t", llm=ia))
    r = c.post("/chat", headers=H, json={"mensagens": [_msg("me passa uma receita de bolo")]}).json()
    assert not r["usou_ia"] and ia.usuario is None


def test_chat_cai_para_modo_simples_se_a_ia_falhar(tmp_path):
    import httpx

    class Quebrada(Eco):
        def gerar(self, s, u):
            raise httpx.ConnectError("fora do ar")
    c = TestClient(criar_app(tmp_path / "x.db", "senha-sintetica", token="t", llm=Quebrada()))
    r = c.post("/chat", headers=H, json={"mensagens": [_msg("o que é malha fina?")]}).json()
    assert "Malha fina" in r["resposta"] and r["aviso"] == "ia_indisponivel"


def test_chat_valida_entrada_e_exige_perfil_aberto(tmp_path, c):
    assert c.post("/chat", headers=H, json={"mensagens": []}).status_code == 422
    assert c.post("/chat", headers=H, json={"mensagens": [{"papel": "sistema", "texto": "x"}]}).status_code == 422
    assert c.post("/chat", headers=H, json={"mensagens": [_msg("x" * 2001)]}).status_code == 422
    b = TestClient(criar_app(tmp_path / "b.db", token="t"))
    assert b.post("/chat", headers=H, json={"mensagens": [_msg("oi")]}).status_code == 423
    assert b.post("/chat", json={"mensagens": [_msg("oi")]}).status_code == 401


def test_chat_saudacao_e_historico_longo(c):
    r = c.post("/chat", headers=H, json={"mensagens": [_msg("oi")]}).json()
    assert "Olá" in r["resposta"]
    longo = [_msg(f"pergunta {i}") for i in range(40)] + [_msg("o que é malha fina?")]
    assert c.post("/chat", headers=H, json={"mensagens": longo[-40:]}).status_code == 200
