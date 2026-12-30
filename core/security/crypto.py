"""Criptografia de campos sensíveis em repouso (AES-256-GCM, chave via scrypt)."""
from __future__ import annotations

import os
from base64 import b64decode, b64encode

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt

_PREFIXO = "enc1:"


def derivar_chave(senha: str, sal: bytes) -> bytes:
    return Scrypt(salt=sal, length=32, n=2**15, r=8, p=1).derive(senha.encode())


def novo_sal() -> bytes:
    return os.urandom(16)


def cifrar(chave: bytes, texto: str) -> str:
    nonce = os.urandom(12)
    return _PREFIXO + b64encode(nonce + AESGCM(chave).encrypt(nonce, texto.encode(), None)).decode()


def decifrar(chave: bytes, token: str) -> str:
    if not token.startswith(_PREFIXO):
        raise ValueError("valor não está cifrado")
    bruto = b64decode(token[len(_PREFIXO):])
    return AESGCM(chave).decrypt(bruto[:12], bruto[12:], None).decode()
