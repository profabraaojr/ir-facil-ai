"""API local (127.0.0.1). Exige token de sessão no cabeçalho X-Token."""
from __future__ import annotations

import os
import secrets
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from agents.interviewer.flow import progresso, proxima, validar
from core.database.store import Armazenamento, SenhaIncorreta
from core.fiscal_rules.ex2027 import registro_2027

EXERCICIO = 2027
AVISO = ("Projeto independente e open source. Não possui vínculo institucional "
         "com a Receita Federal do Brasil.")


class Resposta(BaseModel):
    pergunta_id: str
    valor: bool | int | float | str


def criar_app(db_path: Path, senha: str, token: str | None = None) -> FastAPI:
    token = token or os.environ.get("IRFACIL_TOKEN") or secrets.token_urlsafe(24)
    try:
        banco = Armazenamento(db_path, senha)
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

    @app.get("/status", dependencies=[Depends(auth)])
    def status():
        r = banco.ler_tudo(EXERCICIO)
        feitas, total = progresso(r)
        return {"aviso": AVISO, "exercicio": EXERCICIO, "respondidas": feitas, "total": total,
                "regras_pendentes": len(registro_2027().pendentes())}

    @app.get("/entrevista/proxima", dependencies=[Depends(auth)])
    def prox():
        p = proxima(banco.ler_tudo(EXERCICIO))
        if p is None:
            return {"fim": True}
        return {"fim": False, "id": p.id, "texto": p.texto, "porque": p.porque,
                "documento": p.documento, "tipo": p.tipo}

    @app.post("/entrevista/responder", dependencies=[Depends(auth)])
    def responder(r: Resposta):
        try:
            valor = validar(r.pergunta_id, r.valor)
        except (ValueError, KeyError) as e:
            raise HTTPException(422, "resposta inválida") from e
        banco.gravar(EXERCICIO, r.pergunta_id, valor, agente="entrevistador", origem="usuario")
        return {"ok": True}

    @app.delete("/declaracao", dependencies=[Depends(auth)])
    def excluir():
        banco.excluir_declaracao(EXERCICIO)
        return {"ok": True}

    return app
