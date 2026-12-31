"""Tutor de tela: orienta, nunca age.

- Só funciona com autorização expressa (revogável) e nunca digita, clica ou envia nada.
- Prioriza UI Automation; OCR é complemento. Sem coordenadas fixas.
- Telas de login/senha/CAPTCHA/certificado: não captura nem lê; o usuário faz sozinho.
"""
from __future__ import annotations

import re
import tempfile
import unicodedata
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path


def _n(t: str) -> str:
    return unicodedata.normalize("NFKD", t.lower()).encode("ascii", "ignore").decode()


SENSIVEL = ("senha", "captcha", "certificado digital", "codigo de acesso", "login", "entrar com gov.br",
            "autenticacao", "token", "codigo de verificacao")
ERROS = ("erro", "inconsistencia", "invalido", "obrigatorio", "nao pode", "verifique", "divergen")

# nome da ficha -> (frases que a identificam, o que fazer, tipo de documento de apoio, resposta que a torna relevante)
FICHAS = {
    "Identificação do Contribuinte": (("identificacao do contribuinte",), "Confira nome, CPF e endereço com seus documentos pessoais.", None, None),
    "Rendimentos Tributáveis Recebidos de Pessoa Jurídica": (
        ("rendimentos tributaveis recebidos de pessoa juridica",),
        "Aqui entram os salários de empresas. Localize o informe de rendimentos de cada empresa e compare os valores com o que a tela mostra.",
        "informe_rendimentos", "trabalho_clt"),
    "Rendimentos Tributáveis Recebidos de Pessoa Física": (
        ("rendimentos tributaveis recebidos de pessoa fisica",),
        "Aqui entram valores recebidos de pessoas, como aluguel. Use seus recibos e contratos.", None, "aluguel_recebido"),
    "Rendimentos Isentos e Não Tributáveis": (
        ("rendimentos isentos e nao tributaveis",),
        "Aqui entram rendimentos como poupança e outros isentos. Use o informe do banco ou corretora.",
        "informe_bancario", "investimentos"),
    "Dependentes": (("dependentes",), "Informe apenas quem realmente é seu dependente, com CPF correto.", None, "dependentes"),
    "Pagamentos Efetuados": (("pagamentos efetuados",),
        "Aqui entram despesas como saúde e educação. Use recibos e informes.", "recibo_medico", "despesas_medicas"),
    "Bens e Direitos": (("bens e direitos",), "Liste seus bens (imóveis, veículos, contas). Use escritura, documento do veículo e extratos.", None, "imovel_veiculo"),
    "Dívidas e Ônus Reais": (("dividas e onus reais",), "Informe dívidas relevantes com o documento do credor.", None, None),
}


@dataclass
class Orientacao:
    quando: str
    ficha: str | None
    mensagem: str
    proximo_passo: str
    erros_na_tela: list[str] = field(default_factory=list)
    destaque: dict | None = None  # caixa na tela (x, y, w, h) quando o OCR achou o elemento
    fonte: str = "ui_automation"
    bloqueada: bool = False


class ConsentimentoNegado(PermissionError):
    pass


class Tutor:
    def __init__(self) -> None:
        self._autorizado = False
        self.historico: list[Orientacao] = []

    def autorizar(self) -> None:
        self._autorizado = True

    def revogar(self) -> None:
        self._autorizado = False

    @property
    def autorizado(self) -> bool:
        return self._autorizado

    def orientar_textos(self, titulo: str, textos: list[str], respostas: dict, tipos_docs_confirmados: set[str],
                        fonte: str = "ui_automation", caixas: list[dict] | None = None,
                        por_anexo: bool = False) -> Orientacao:
        # Print anexado: o próprio ato de anexar é o consentimento, nenhuma tela é lida.
        if not self._autorizado and not por_anexo:
            raise ConsentimentoNegado("autorização de leitura de tela não concedida")
        junto = _n(titulo + " " + " ".join(textos))
        agora = datetime.now(UTC).isoformat()
        if any(s in junto for s in SENSIVEL):
            o = Orientacao(agora, None, "Esta tela pede login, senha, código ou certificado. Eu não leio nem ajudo "
                           "nessa parte: faça você mesmo com calma e me chame de novo depois.",
                           "Conclua o acesso e volte para a declaração.", bloqueada=True, fonte=fonte)
            self.historico.append(o)
            return o
        ficha, dica, tipo, cond = None, "Não reconheci esta tela. Veja o menu lateral do programa oficial.", None, None
        for nome, (frases, texto, t, c) in FICHAS.items():
            if any(f in junto for f in frases):
                ficha, dica, tipo, cond = nome, texto, t, c
                break
        msg = f"Você está na ficha «{ficha}». {dica}" if ficha else dica
        passo = "Confira cada valor com o documento original antes de avançar."
        if tipo and respostas.get(cond) is True:
            if tipo in tipos_docs_confirmados:
                passo = "Você já confirmou o documento desta ficha no IR Fácil AI: compare os valores da tela com ele, campo a campo."
            else:
                passo = "Ainda não há documento confirmado para esta ficha. Localize o documento e confirme-o no IR Fácil AI antes de preencher."
        elif cond and respostas.get(cond) is False:
            passo = "Pela sua entrevista, esta ficha provavelmente não se aplica a você. Se a tela pedir dados, confirme se é mesmo necessário."
        erros = [t.strip() for t in textos if any(e in _n(t) for e in ERROS)][:5]
        if erros:
            passo = "Há mensagem(ns) de erro na tela. Leia com atenção e corrija o campo indicado antes de continuar."
        destaque = None
        for c in caixas or []:
            if any(e in _n(c["texto"]) for e in ("erro", "obrigatorio", "invalido")):
                destaque = {k: c[k] for k in "xywh"}
                break
        o = Orientacao(agora, ficha, msg, passo, erros, destaque, fonte)
        self.historico.append(o)
        return o


def capturar_e_orientar(tutor: Tutor, respostas: dict, tipos: set[str]) -> Orientacao:
    """Captura autorizada da janela ativa. Imagem temporária é apagada ao final."""
    if not tutor.autorizado:
        raise ConsentimentoNegado("autorização de leitura de tela não concedida")
    import uiautomation as auto

    janela = auto.GetForegroundControl()
    titulo = janela.Name or ""
    if any(s in _n(titulo) for s in SENSIVEL):
        return tutor.orientar_textos(titulo, [], respostas, tipos)
    textos = _textos_uia(janela)
    if len(textos) >= 5:
        return tutor.orientar_textos(titulo, textos, respostas, tipos, "ui_automation")
    from PIL import ImageGrab

    from core.document_processing.ocr import ocr_palavras

    with tempfile.TemporaryDirectory() as tmp:
        img = Path(tmp) / "tela.png"
        ImageGrab.grab().save(img)
        caixas = ocr_palavras(img)
    return tutor.orientar_textos(titulo, [" ".join(c["texto"] for c in caixas)], respostas, tipos, "ocr", caixas)


LIMITE_BYTES = 10 * 1024 * 1024
LIMITE_PIXELS = 40_000_000  # barra "bombas de descompressão"


class ImagemInvalida(ValueError):
    pass


def orientar_imagem(tutor: Tutor, dados: bytes, respostas: dict, tipos: set[str]) -> Orientacao:
    """Orienta a partir de um print anexado pelo usuário. A imagem só existe em pasta temporária
    durante o OCR e é apagada em seguida; nada é guardado."""
    if not dados or len(dados) > LIMITE_BYTES:
        raise ImagemInvalida("imagem vazia ou maior que 10 MB")
    from io import BytesIO

    from PIL import Image, UnidentifiedImageError

    from core.document_processing.ocr import ocr_palavras

    try:
        img = Image.open(BytesIO(dados))
        if img.format not in ("PNG", "JPEG", "WEBP", "BMP") or img.width * img.height > LIMITE_PIXELS:
            raise ImagemInvalida("use um print em PNG, JPG, WEBP ou BMP de tamanho normal")
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as e:
        raise ImagemInvalida("não consegui abrir este arquivo como imagem") from e
    with tempfile.TemporaryDirectory() as tmp:
        arq = Path(tmp) / "print.png"
        img.convert("RGB").save(arq)  # reescreve: descarta metadados e formatos estranhos
        caixas = ocr_palavras(arq)
    return tutor.orientar_textos("", _linhas(caixas), respostas, tipos, "print", caixas, por_anexo=True)


def _linhas(caixas: list[dict]) -> list[str]:
    """Junta as palavras do OCR em linhas de texto (por proximidade vertical), para que uma
    mensagem de erro apareça sozinha em vez de misturada com a tela inteira."""
    linhas: list[list[dict]] = []
    for c in sorted(caixas, key=lambda c: (c["y"], c["x"])):
        if linhas and abs(c["y"] - linhas[-1][0]["y"]) <= max(6, 0.6 * c["h"]):
            linhas[-1].append(c)
        else:
            linhas.append([c])
    return [" ".join(p["texto"] for p in sorted(l, key=lambda c: c["x"])) for l in linhas]


def _textos_uia(janela, limite: int = 400) -> list[str]:
    out: list[str] = []
    for ctl, _ in _percorrer(janela, 8):
        n = (ctl.Name or "").strip()
        if n and len(n) < 200 and not re.fullmatch(r"\d{3}\.\d{3}\.\d{3}-\d{2}", n):
            out.append(n)
        if len(out) >= limite:
            break
    return out


def _percorrer(ctl, prof):
    from collections import deque
    fila = deque([(ctl, 0)])
    while fila:
        c, d = fila.popleft()
        yield c, d
        if d < prof:
            for f in c.GetChildren():
                fila.append((f, d + 1))
