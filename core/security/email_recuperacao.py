"""Envio da chave de recuperação pelo SMTP do próprio usuário (sem serviço de terceiros do projeto).

Nada aqui é registrado em log: nem a chave, nem a senha do SMTP. Mensagens de erro são genéricas.
"""
from __future__ import annotations

import re
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage

_EMAIL = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)+$")


class ErroEnvio(Exception):
    """Falha ao enviar; a mensagem é segura para mostrar ao usuário."""


@dataclass(frozen=True)
class ConfigSmtp:
    servidor: str
    porta: int
    usuario: str
    senha: str
    remetente: str | None = None  # padrão: o próprio usuário do SMTP, se for um e-mail

    @classmethod
    def de_dict(cls, d: dict) -> ConfigSmtp:
        return cls(str(d["servidor"]).strip(), int(d["porta"]), str(d["usuario"]).strip(),
                   str(d["senha"]), (d.get("remetente") or None))


def email_valido(texto: str) -> bool:
    return len(texto) <= 254 and bool(_EMAIL.match(texto))


def mascarar_email(email: str) -> str:
    """maria.silva@gmail.com -> m***@gmail.com"""
    nome, _, dominio = email.partition("@")
    return f"{nome[:1]}***@{dominio}"


def montar_mensagem(remetente: str, destino: str, chave: str) -> EmailMessage:
    m = EmailMessage()
    m["Subject"] = "IR Fácil AI — sua chave de recuperação"
    m["From"] = remetente
    m["To"] = destino
    m.set_content(
        "Esta é a chave de recuperação do seu perfil no IR Fácil AI:\n\n"
        f"    {chave}\n\n"
        "Use-a em \"Esqueci minha senha\" para criar uma nova senha sem perder seus dados.\n\n"
        "Guarde este e-mail em local seguro. Quem tiver esta chave E o arquivo de dados do seu "
        "computador consegue abrir seus dados fiscais. Não encaminhe a ninguém.\n"
        "Se você não pediu isto, ignore esta mensagem.\n\n"
        "Projeto independente e open source, sem vínculo com a Receita Federal do Brasil.\n"
    )
    return m


def enviar_chave(cfg: ConfigSmtp, destino: str, chave: str, *, timeout: float = 20.0) -> None:
    if not email_valido(destino):
        raise ErroEnvio("E-mail de destino inválido.")
    if not cfg.servidor or not 0 < cfg.porta < 65536:
        raise ErroEnvio("Servidor ou porta do e-mail inválidos.")
    remetente = cfg.remetente or (cfg.usuario if email_valido(cfg.usuario) else destino)
    msg = montar_mensagem(remetente, destino, chave)
    ctx = ssl.create_default_context()
    try:
        if cfg.porta == 465:
            with smtplib.SMTP_SSL(cfg.servidor, cfg.porta, timeout=timeout, context=ctx) as s:
                s.login(cfg.usuario, cfg.senha)
                s.send_message(msg)
        else:
            with smtplib.SMTP(cfg.servidor, cfg.porta, timeout=timeout) as s:
                s.starttls(context=ctx)  # nunca envia a chave em texto puro
                s.login(cfg.usuario, cfg.senha)
                s.send_message(msg)
    except smtplib.SMTPAuthenticationError as e:
        raise ErroEnvio("O servidor recusou o usuário ou a senha de app.") from e
    except (smtplib.SMTPException, OSError) as e:
        raise ErroEnvio("Não consegui conectar ao servidor de e-mail. Confira servidor e porta.") from e
