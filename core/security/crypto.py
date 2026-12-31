"""Criptografia de campos sensíveis em repouso (AES-256-GCM, chave via scrypt)."""
from __future__ import annotations

import os
import secrets
from base64 import b32encode, b64decode, b64encode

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


# --- Chave de recuperação -------------------------------------------------------------------
# 160 bits aleatórios em base32 (32 caracteres, em grupos de 4). Sozinha ela abre o envelope
# que guarda a chave dos dados: trate-a como uma segunda senha.
TAM_CHAVE_RECUPERACAO = 32


def nova_chave_recuperacao() -> str:
    bruto = b32encode(secrets.token_bytes(20)).decode()
    return "-".join(bruto[i:i + 4] for i in range(0, TAM_CHAVE_RECUPERACAO, 4))


def normalizar_chave_recuperacao(texto: str) -> str:
    """Aceita minúsculas, espaços e hífens colados/digitados à mão."""
    return "".join(c for c in texto.upper() if c.isalnum())


def chave_recuperacao_valida(texto: str) -> bool:
    n = normalizar_chave_recuperacao(texto)
    return len(n) == TAM_CHAVE_RECUPERACAO and all(c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567" for c in n)
