import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from app.backend.main import criar_app
from tests.unit.test_documentos import TEXTO

H = {"X-Token": "t"}


@pytest.fixture
def ctx(tmp_path):
    docs = tmp_path / "docs"
    docs.mkdir()
    d = pymupdf.open()
    d.new_page().insert_text((50, 72), TEXTO, fontsize=9)
    d.save(docs / "informe.pdf")
    c = TestClient(criar_app(tmp_path / "x.db", "s", token="t"))
    c.post("/consentimento", headers=H, json={"tipo": "dados_sensiveis"})
    return c, docs, tmp_path


def test_pasta_nao_autorizada_bloqueia(ctx):
    c, docs, _ = ctx
    r = c.post("/documentos/analisar", headers=H, json={"caminho": str(docs / "informe.pdf")})
    assert r.status_code == 403


def test_fluxo_analisar_duplicar_confirmar(ctx):
    c, docs, _ = ctx
    c.post("/pastas", headers=H, json={"caminho": str(docs)})
    r = c.post("/documentos/analisar", headers=H, json={"caminho": str(docs / "informe.pdf")}).json()
    assert not r["duplicado"] and r["proposta"]["confirmado"] is False
    r2 = c.post("/documentos/analisar", headers=H, json={"caminho": str(docs / "informe.pdf")}).json()
    assert r2["duplicado"]
    sha = r["proposta"]["sha256"]
    assert len(c.get("/documentos", headers=H).json()) == 1
    assert c.post("/documentos/confirmar", headers=H, json={"sha256": sha}).status_code == 200
    assert c.get("/documentos", headers=H).json()[0]["confirmado"] is True


def test_caminho_fora_via_dotdot(ctx):
    c, docs, tmp = ctx
    (tmp / "segredo.pdf").write_bytes(b"x")
    c.post("/pastas", headers=H, json={"caminho": str(docs)})
    r = c.post("/documentos/analisar", headers=H, json={"caminho": str(docs / ".." / "segredo.pdf")})
    assert r.status_code == 403


def test_ocr_de_imagem_sintetica(ctx):
    c, docs, _ = ctx
    img = Image.new("RGB", (1400, 420), "white")
    f = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 38)
    dr = ImageDraw.Draw(img)
    for i, linha in enumerate(["Comprovante de Rendimentos Pagos", "Ano-calendário 2026",
                               "CPF: 123.456.789-09", "Total: R$ 48.000,00"]):
        dr.text((30, 20 + i * 90), linha, fill="black", font=f)
    img.save(docs / "scan.png")
    c.post("/pastas", headers=H, json={"caminho": str(docs)})
    p = c.post("/documentos/analisar", headers=H, json={"caminho": str(docs / "scan.png")}).json()["proposta"]
    assert p["valores"] == [48000.0] and p["ano_calendario"] == 2026
    assert any("OCR" in a for a in p["alertas"])
