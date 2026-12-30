"""Inicia a API local. O token vem de IRFACIL_TOKEN (gerado pelo app desktop)."""
from __future__ import annotations

import os
import secrets
from pathlib import Path

import uvicorn

from app.backend.main import criar_app

PORTA = 8765


def caminho_perfil() -> Path:
    if "IRFACIL_DB" in os.environ:  # usado nos testes e2e
        return Path(os.environ["IRFACIL_DB"])
    base = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "IRFacilAI"
    base.mkdir(parents=True, exist_ok=True)
    return base / "perfil.db"


if __name__ == "__main__":
    token = os.environ.get("IRFACIL_TOKEN") or secrets.token_urlsafe(24)
    if "IRFACIL_TOKEN" not in os.environ:
        print(f"IRFACIL_TOKEN={token}  (modo desenvolvimento)", flush=True)
    uvicorn.run(criar_app(caminho_perfil(), token=token), host="127.0.0.1", port=PORTA,
                log_level="warning", access_log=False)
