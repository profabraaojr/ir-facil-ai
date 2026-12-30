"""Interface independente de fornecedor. Só o provedor local (Ollama) vem habilitado."""
from __future__ import annotations

from typing import Protocol

import httpx


class LLMProvider(Protocol):
    nome: str
    externo: bool

    def gerar(self, sistema: str, usuario: str) -> str: ...


class OllamaLocal:
    nome = "ollama"
    externo = False

    def __init__(self, modelo: str = "qwen2.5:3b", url: str = "http://127.0.0.1:11434") -> None:
        self.modelo, self.url = modelo, url

    def disponivel(self) -> bool:
        try:
            r = httpx.get(f"{self.url}/api/tags", timeout=2)
            return any(m["name"].startswith(self.modelo.split(":")[0]) for m in r.json().get("models", []))
        except (httpx.HTTPError, ValueError, KeyError):
            return False

    def gerar(self, sistema: str, usuario: str) -> str:
        r = httpx.post(f"{self.url}/api/chat", timeout=300, json={
            "model": self.modelo, "stream": False, "options": {"temperature": 0.1, "num_ctx": 4096},
            "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": usuario}]})
        r.raise_for_status()
        return r.json()["message"]["content"]


def provedor_externo_permitido(p: LLMProvider, consentimento_explicito: bool) -> bool:
    return (not p.externo) or consentimento_explicito
