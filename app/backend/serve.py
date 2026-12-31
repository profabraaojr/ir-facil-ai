"""Inicia a API local. O token vem de IRFACIL_TOKEN (gerado pelo app desktop)."""
from __future__ import annotations

import os
import secrets
import threading
import time
from pathlib import Path

import uvicorn

from app.backend.main import criar_app

PORTA = int(os.environ.get("IRFACIL_PORT", "8765"))  # só os testes e2e usam outra porta
_SYNCHRONIZE = 0x00100000


def _processo_vivo(pid: int) -> bool:
    """Windows: OpenProcess + espera zero (nunca os.kill, que no Windows termina o processo)."""
    import ctypes
    h = ctypes.windll.kernel32.OpenProcess(_SYNCHRONIZE, False, pid)
    if not h:
        return False
    try:
        return ctypes.windll.kernel32.WaitForSingleObject(h, 0) == 0x102  # WAIT_TIMEOUT: ainda vivo
    finally:
        ctypes.windll.kernel32.CloseHandle(h)


def vigiar_pai(pid: int) -> None:
    def laco() -> None:
        while _processo_vivo(pid):
            time.sleep(2)
        os._exit(0)  # o app fechou (mesmo à força): não deixar a API órfã
    threading.Thread(target=laco, daemon=True).start()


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
    if os.environ.get("IRFACIL_PARENT_PID", "").isdigit() and os.name == "nt":
        vigiar_pai(int(os.environ["IRFACIL_PARENT_PID"]))
    uvicorn.run(criar_app(caminho_perfil(), token=token), host="127.0.0.1", port=PORTA,
                log_level="warning", access_log=False)
