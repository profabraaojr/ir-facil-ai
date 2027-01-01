"""API local (127.0.0.1). Exige token de sessão no cabeçalho X-Token."""
from __future__ import annotations

import base64
import binascii
import os
import secrets
import time
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agents.assistente import Assistente
from agents.auditor.audit import AVISO_FINAL, Nivel, auditar
from agents.chat import Chatbot
from agents.interviewer.flow import progresso, proxima, validar
from agents.llm import OllamaLocal
from agents.screen_tutor.tutor import (
    ConsentimentoNegado,
    ImagemInvalida,
    Tutor,
    capturar_e_orientar,
    orientar_imagem,
)
from core.database.store import Armazenamento, ChaveRecuperacaoInvalida, SenhaIncorreta
from core.document_processing.extract import (
    EXTENSOES,
    analisar_arquivo,
    pasta_autorizada,
    pasta_permitida_para_autorizar,
)
from core.fiscal_rules.ex2027 import registro_2027
from core.knowledge import guias
from core.knowledge.rag import RAIZ
from core.security.email_recuperacao import (
    ConfigSmtp,
    ErroEnvio,
    email_valido,
    enviar_chave,
    mascarar_email,
)

EXERCICIO = 2027
VERSAO_TEXTOS = "2026-12-30"  # muda junto com PRIVACY.md e TERMOS.md; força novo aceite
CONSENTIMENTOS = ("termos", "dados_sensiveis")
AVISO = ("Projeto independente e open source. Não possui vínculo institucional "
         "com a Receita Federal do Brasil.")


class Resposta(BaseModel):
    pergunta_id: str
    valor: bool | int | float | str


class Pasta(BaseModel):
    caminho: str


class Arquivo(BaseModel):
    caminho: str


class Confirmacao(BaseModel):
    sha256: str


class Pergunta(BaseModel):
    texto: str


class TextosTela(BaseModel):
    titulo: str = ""
    textos: list[str]


MIN_SENHA_NOVA = 12     # perfis novos e senhas trocadas
MIN_SENHA_ANTIGA = 8    # perfis criados antes desta versão continuam abrindo


def atraso_senha(erros: int) -> float:
    """Espera antes de aceitar nova tentativa, em segundos: 1, 2, 4, ... limitado a 60."""
    return min(2.0 ** (erros - 1), 60.0)


class Senha(BaseModel):
    senha: str


class SmtpIn(BaseModel):
    servidor: str
    porta: int = 587
    usuario: str
    senha: str
    remetente: str | None = None


class ConfigRecuperacao(BaseModel):
    email: str
    smtp: SmtpIn | None = None  # omitido = reaproveita o SMTP já salvo, se houver


class Recuperar(BaseModel):
    chave: str
    nova_senha: str


class Consentimento(BaseModel):
    tipo: Literal["termos", "dados_sensiveis"]


class MensagemChat(BaseModel):
    papel: Literal["usuario", "assistente"]
    texto: str = Field(max_length=2000)


class ConversaChat(BaseModel):
    mensagens: list[MensagemChat] = Field(min_length=1, max_length=40)


class ImagemTela(BaseModel):
    imagem_base64: str = Field(max_length=14_500_000)  # ~10 MB de imagem


class Redefinir(BaseModel):
    confirmacao: str


class _Cofre:
    """Mantém o banco só em memória depois do desbloqueio; o disco nunca guarda a senha."""

    banco: Armazenamento | None = None

    def __call__(self) -> Armazenamento:
        if self.banco is None:
            raise HTTPException(423, "perfil bloqueado")
        return self.banco


def criar_app(db_path: Path, senha: str | None = None, token: str | None = None, llm=None) -> FastAPI:
    token = token or os.environ.get("IRFACIL_TOKEN") or secrets.token_urlsafe(24)
    cofre = _Cofre()
    tutor = Tutor()
    ollama = OllamaLocal()
    ia = llm  # provedor injetável (testes); None = detectar Ollama local ao perguntar; False = sem IA

    def provedor_ia():
        if ia is False:
            return None
        return ia or (ollama if ollama.disponivel() else None)
    if senha is not None:
        try:
            cofre.banco = Armazenamento(db_path, senha)
        except SenhaIncorreta as e:
            raise SystemExit("Senha do perfil incorreta") from e
    app = FastAPI(title="IR Fácil AI", docs_url=None, redoc_url=None)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://tauri.localhost",
                       "tauri://localhost"],
        allow_methods=["GET", "POST", "DELETE"], allow_headers=["X-Token", "Content-Type"],
    )

    def auth(x_token: str = Header(default="")) -> None:
        if not secrets.compare_digest(x_token, token):
            raise HTTPException(401, "não autorizado")

    @app.get("/perfil", dependencies=[Depends(auth)])
    def perfil():
        rec = Armazenamento.info_recuperacao(db_path)
        return {"existe": db_path.exists(), "desbloqueado": cofre.banco is not None,
                "recuperacao": rec["ativa"], "email_recuperacao": rec["email"]}

    falhas = {"n": 0}  # tentativas erradas seguidas; zera ao acertar

    @app.post("/perfil/desbloquear", dependencies=[Depends(auth)])
    def desbloquear(s: Senha):
        criando = not db_path.exists()
        if len(s.senha) < (MIN_SENHA_NOVA if criando else MIN_SENHA_ANTIGA):
            raise HTTPException(422, f"use pelo menos {MIN_SENHA_NOVA if criando else MIN_SENHA_ANTIGA} caracteres")
        if falhas["n"]:
            time.sleep(atraso_senha(falhas["n"]))  # atraso cresce a cada erro: 1 s, 2 s, 4 s... até 60 s
        try:
            cofre.banco = Armazenamento(db_path, s.senha)
        except SenhaIncorreta as e:
            falhas["n"] += 1
            raise HTTPException(403, "senha incorreta") from e
        falhas["n"] = 0
        return {"ok": True}

    def enviar_guardado(banco: Armazenamento, chave: str) -> tuple[bool, str | None]:
        """Envia a chave ao e-mail cadastrado usando o SMTP salvo (cifrado no perfil)."""
        dados = banco.ler_tudo(0)
        email, smtp = dados.get("email_recuperacao"), dados.get("smtp")
        if not email or not smtp:
            return False, None
        try:
            enviar_chave(ConfigSmtp.de_dict(smtp), email, chave)
            return True, None
        except ErroEnvio as e:
            return False, str(e)

    @app.post("/recuperacao/configurar", dependencies=[Depends(auth)])
    def configurar_recuperacao(c: ConfigRecuperacao):
        """Gera a chave de recuperação, grava o e-mail e tenta enviá-la. A chave volta na
        resposta uma única vez: o app a mostra na tela mesmo que o envio falhe."""
        banco = cofre()
        email = c.email.strip()
        if not email_valido(email):
            raise HTTPException(422, "e-mail inválido")
        if c.smtp is not None:
            if not c.smtp.servidor.strip() or not 0 < c.smtp.porta < 65536:
                raise HTTPException(422, "servidor ou porta inválidos")
            banco.gravar(0, "smtp", c.smtp.model_dump(), agente="recuperacao", origem="usuario")
        banco.gravar(0, "email_recuperacao", email, agente="recuperacao", origem="usuario")
        chave = banco.configurar_recuperacao(mascarar_email(email))
        enviado, erro = enviar_guardado(banco, chave)
        return {"chave": chave, "enviado": enviado, "erro": erro,
                "smtp_configurado": "smtp" in banco.ler_tudo(0), "email": mascarar_email(email)}

    @app.post("/perfil/recuperar", dependencies=[Depends(auth)])
    def recuperar(r: Recuperar):
        if len(r.nova_senha) < MIN_SENHA_NOVA:
            raise HTTPException(422, f"use pelo menos {MIN_SENHA_NOVA} caracteres")
        try:
            banco = Armazenamento.recuperar(db_path, r.chave, r.nova_senha)
        except ChaveRecuperacaoInvalida as e:
            time.sleep(1.0)  # freia tentativa em série
            raise HTTPException(403, "chave de recuperação inválida") from e
        if cofre.banco is not None:
            cofre.banco.con.close()
        cofre.banco = banco
        nova = banco.configurar_recuperacao()  # a chave usada deixa de valer
        enviado, erro = enviar_guardado(banco, nova)
        return {"ok": True, "chave": nova, "enviado": enviado, "erro": erro}

    @app.post("/perfil/redefinir", dependencies=[Depends(auth)])
    def redefinir(r: Redefinir):
        """Apaga o perfil deste computador (dados, senha e chave de recuperação). Funciona com o
        perfil bloqueado: é a saída para quem perdeu a senha E a chave. Não há desfazer."""
        if r.confirmacao.strip().upper() != "APAGAR":
            raise HTTPException(422, "digite APAGAR para confirmar")
        if cofre.banco is not None:
            cofre.banco.con.close()
            cofre.banco = None
        tutor.revogar()  # esquece consentimento e histórico do tutor de tela
        tutor.historico.clear()
        try:
            for sufixo in ("", "-wal", "-shm", "-journal"):
                Path(str(db_path) + sufixo).unlink(missing_ok=True)
        except PermissionError as e:
            raise HTTPException(409, "o perfil está em uso por outro programa") from e
        return {"ok": True}

    def consentimentos(banco: Armazenamento) -> dict:
        reg = banco.ler_tudo(0).get("consentimentos", {})
        return {t: reg.get(t, {}).get("versao") == VERSAO_TEXTOS for t in CONSENTIMENTOS}

    @app.get("/consentimento", dependencies=[Depends(auth)])
    def ver_consentimento():
        return {**consentimentos(cofre()), "versao": VERSAO_TEXTOS}

    @app.post("/consentimento", dependencies=[Depends(auth)])
    def dar_consentimento(c: Consentimento):
        """Registra o aceite (com data e versão dos textos) dentro do perfil cifrado."""
        banco = cofre()
        reg = dict(banco.ler_tudo(0).get("consentimentos", {}))
        reg[c.tipo] = {"versao": VERSAO_TEXTOS, "em": datetime.now(UTC).isoformat()}
        banco.gravar(0, "consentimentos", reg, agente="usuario", origem="usuario")
        return {**consentimentos(banco), "versao": VERSAO_TEXTOS}

    @app.get("/juridico", dependencies=[Depends(auth)])
    def juridico():
        def ler(nome: str) -> str:
            f = RAIZ / nome
            return f.read_text(encoding="utf-8") if f.exists() else ""
        return {"versao": VERSAO_TEXTOS, "privacidade": ler("PRIVACY.md"), "termos": ler("TERMOS.md")}

    @app.get("/exportar", dependencies=[Depends(auth)])
    def exportar():
        """Portabilidade (LGPD art. 18, V): tudo o que o app guarda sobre você, em JSON legível.
        Nunca inclui senha, chave de recuperação nem credenciais de SMTP."""
        banco = cofre()
        geral = {k: v for k, v in banco.ler_tudo(0).items() if k != "smtp"}
        return {"exportado_em": datetime.now(UTC).isoformat(), "versao_textos": VERSAO_TEXTOS, "exercicio": EXERCICIO,
                "respostas": banco.ler_tudo(EXERCICIO), "configuracoes": geral, "documentos": banco.listar_documentos(),
                "trilha": [dict(zip(("quando", "agente", "operacao", "chave"), t, strict=True)) for t in banco.trilha()]}

    @app.get("/status", dependencies=[Depends(auth)])
    def status():
        banco = cofre()
        r = banco.ler_tudo(EXERCICIO)
        feitas, total = progresso(r)
        return {"aviso": AVISO, "exercicio": EXERCICIO, "respondidas": feitas, "total": total,
                "regras_pendentes": len(registro_2027().pendentes())}

    @app.get("/entrevista/proxima", dependencies=[Depends(auth)])
    def prox():
        banco = cofre()
        p = proxima(banco.ler_tudo(EXERCICIO))
        if p is None:
            return {"fim": True}
        return {"fim": False, "id": p.id, "texto": p.texto, "porque": p.porque,
                "documento": p.documento, "tipo": p.tipo}

    @app.post("/entrevista/responder", dependencies=[Depends(auth)])
    def responder(r: Resposta):
        banco = cofre()
        try:
            valor = validar(r.pergunta_id, r.valor)
        except (ValueError, KeyError) as e:
            raise HTTPException(422, "resposta inválida") from e
        banco.gravar(EXERCICIO, r.pergunta_id, valor, agente="entrevistador", origem="usuario")
        return {"ok": True}

    @app.delete("/declaracao", dependencies=[Depends(auth)])
    def excluir():
        banco = cofre()
        banco.excluir_declaracao(EXERCICIO)
        return {"ok": True}

    def pastas() -> list[Path]:
        banco = cofre()
        return [Path(x) for x in banco.ler_tudo(0).get("pastas_autorizadas", [])]

    @app.post("/pastas", dependencies=[Depends(auth)])
    def autorizar_pasta(p: Pasta):
        banco = cofre()
        d = Path(p.caminho)
        if not d.is_dir():
            raise HTTPException(422, "pasta inexistente")
        if not pasta_permitida_para_autorizar(d):
            raise HTTPException(422, "escolha uma pasta específica com seus documentos, não o disco todo ou pastas do sistema")
        lista = sorted({str(x) for x in pastas()} | {str(d.resolve())})
        banco.gravar(0, "pastas_autorizadas", lista, agente="usuario", origem="usuario")
        return {"pastas": lista}

    @app.get("/pastas", dependencies=[Depends(auth)])
    def listar_pastas():
        cofre()  # exige desbloqueio
        return {"pastas": [str(x) for x in pastas()]}

    @app.get("/pastas/arquivos", dependencies=[Depends(auth)])
    def arquivos():
        achados: list[str] = []
        for pasta in pastas():
            if not pasta.is_dir():
                continue
            for f in pasta.rglob("*"):
                if f.is_file() and f.suffix.lower() in EXTENSOES and not f.is_symlink():
                    achados.append(str(f))
                if len(achados) >= 500:
                    break
        return {"arquivos": sorted(achados)}

    @app.post("/documentos/analisar", dependencies=[Depends(auth)])
    def analisar(a: Arquivo):
        banco = cofre()
        if not consentimentos(banco)["dados_sensiveis"]:
            # documentos podem conter dados de saúde (LGPD art. 11): exige consentimento específico
            raise HTTPException(428, "consentimento para dados sensíveis necessário")
        c = Path(a.caminho)
        if not pasta_autorizada(c, pastas()):
            raise HTTPException(403, "pasta não autorizada pelo usuário")
        try:
            prop = analisar_arquivo(c, EXERCICIO - 1)
        except (ValueError, NotImplementedError, OSError, RuntimeError) as e:
            raise HTTPException(422, "não foi possível ler este documento") from e
        dados = asdict(prop)
        novo = banco.registrar_documento(prop.sha256, prop.arquivo, dados, agente="analista_documental")
        return {"duplicado": not novo, "proposta": dados}

    @app.get("/documentos", dependencies=[Depends(auth)])
    def listar():
        banco = cofre()
        return banco.listar_documentos()

    @app.post("/documentos/confirmar", dependencies=[Depends(auth)])
    def confirmar(c: Confirmacao):
        banco = cofre()
        if not banco.confirmar_documento(c.sha256):
            raise HTTPException(404, "documento não encontrado")
        return {"ok": True}

    @app.get("/auditoria", dependencies=[Depends(auth)])
    def auditoria():
        banco = cofre()
        itens = auditar(banco.ler_tudo(EXERCICIO), banco.listar_documentos(), EXERCICIO - 1)
        return {"aviso": AVISO_FINAL, "apontamentos": [asdict(i) for i in itens]}

    @app.get("/guias", dependencies=[Depends(auth)])
    def listar_guias():
        return guias.todos()

    @app.post("/assistente", dependencies=[Depends(auth)])
    def assistente(p: Pergunta):
        cofre()
        return Assistente(provedor_ia(), EXERCICIO).perguntar(p.texto[:500])

    @app.post("/chat", dependencies=[Depends(auth)])
    def chat(c: ConversaChat):
        """Chatbot de dúvidas. O histórico vem do app (não é guardado) e o estado do usuário é
        resumido sem valores: só o que falta fazer."""
        banco = cofre()
        respostas = banco.ler_tudo(EXERCICIO)
        docs = banco.listar_documentos()
        feitas, total = progresso(respostas)
        p = proxima(respostas)
        estado = {
            "respondidas": feitas, "total": total, "proxima_pergunta": p.texto if p else None,
            "pendencias": [f"{a.problema} ({a.orientacao})" for a in auditar(respostas, docs, EXERCICIO - 1) if a.nivel != Nivel.VERDE][:8],
            "docs_confirmados": sorted({d["dados"]["tipo"] for d in docs if d["confirmado"]}),
        }
        provedor = provedor_ia()
        msgs = [m.model_dump() for m in c.mensagens]
        try:
            return Chatbot(provedor, EXERCICIO).responder(msgs, estado)
        except (httpx.HTTPError, KeyError, ValueError):
            if provedor is None:
                raise
            # modelo local fora do ar ou respondeu algo inesperado: cai para o modo simples
            return {**Chatbot(None, EXERCICIO).responder(msgs, estado), "aviso": "ia_indisponivel"}

    def _tipos_confirmados() -> set[str]:
        return {d["dados"]["tipo"] for d in cofre().listar_documentos() if d["confirmado"]}

    @app.post("/tutor/autorizar", dependencies=[Depends(auth)])
    def tutor_autorizar():
        cofre().gravar(0, "tutor_autorizado", True, agente="usuario", origem="usuario")
        tutor.autorizar()
        return {"autorizado": True}

    @app.post("/tutor/revogar", dependencies=[Depends(auth)])
    def tutor_revogar():
        cofre().gravar(0, "tutor_autorizado", False, agente="usuario", origem="usuario")
        tutor.revogar()
        return {"autorizado": False}

    @app.post("/tutor/orientar", dependencies=[Depends(auth)])
    def tutor_orientar():
        try:
            o = capturar_e_orientar(tutor, cofre().ler_tudo(EXERCICIO), _tipos_confirmados())
        except ConsentimentoNegado as e:
            raise HTTPException(403, "autorize a leitura de tela primeiro") from e
        except (OSError, RuntimeError) as e:
            raise HTTPException(500, "não consegui ler a tela") from e
        return asdict(o)

    @app.post("/tutor/orientar-imagem", dependencies=[Depends(auth)])
    def tutor_orientar_imagem(i: ImagemTela):
        """Print anexado pelo usuário (ou colado). Não exige 'autorizar leitura de tela'."""
        banco = cofre()
        bruto = i.imagem_base64.split(",", 1)[-1]  # aceita data URL
        try:
            dados = base64.b64decode(bruto, validate=True)
            o = orientar_imagem(tutor, dados, banco.ler_tudo(EXERCICIO), _tipos_confirmados())
        except (binascii.Error, ValueError, ImagemInvalida) as e:
            raise HTTPException(422, str(e) if isinstance(e, ImagemInvalida) else "imagem inválida") from e
        except RuntimeError as e:  # Tesseract ausente ou falhou
            raise HTTPException(503, "não consegui ler o texto do print; instale o Tesseract OCR") from e
        return asdict(o)

    @app.post("/tutor/orientar-texto", dependencies=[Depends(auth)])
    def tutor_orientar_texto(t: TextosTela):
        try:
            o = tutor.orientar_textos(t.titulo, t.textos[:400], cofre().ler_tudo(EXERCICIO), _tipos_confirmados())
        except ConsentimentoNegado as e:
            raise HTTPException(403, "autorize a leitura de tela primeiro") from e
        return asdict(o)

    @app.get("/tutor/historico", dependencies=[Depends(auth)])
    def tutor_historico():
        return [asdict(o) for o in tutor.historico[-50:]]

    return app
