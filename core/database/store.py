"""Armazenamento local SQLite. Dados fiscais cifrados; toda alteração gera trilha de auditoria.

A trilha registra QUEM alterou, QUAL chave e QUANDO — nunca o valor (logs sem dados sensíveis).
"""
from __future__ import annotations

import json
import os
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from core.security.crypto import (
    chave_recuperacao_valida,
    cifrar,
    decifrar,
    derivar_chave,
    normalizar_chave_recuperacao,
    nova_chave_recuperacao,
    novo_sal,
)

_SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS respostas (
  exercicio INTEGER NOT NULL, chave TEXT NOT NULL, valor TEXT NOT NULL,
  origem TEXT NOT NULL, atualizado_em TEXT NOT NULL, PRIMARY KEY (exercicio, chave));
CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, agente TEXT NOT NULL,
  operacao TEXT NOT NULL, chave TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS documentos (
  sha256 TEXT PRIMARY KEY, arquivo TEXT NOT NULL, dados TEXT NOT NULL,
  confirmado INTEGER NOT NULL DEFAULT 0, registrado_em TEXT NOT NULL);
"""


class SenhaIncorreta(Exception):
    pass


class ChaveRecuperacaoInvalida(Exception):
    pass


class Armazenamento:
    """Duas camadas de chave: a chave dos dados (DEK, aleatória) cifra o conteúdo; a senha e a
    chave de recuperação são dois "envelopes" independentes que guardam a DEK. Trocar a senha
    ou a chave de recuperação só refaz um envelope — os dados não são recifrados."""

    def __init__(self, caminho: Path | str, senha: str) -> None:
        self.con = sqlite3.connect(caminho, check_same_thread=False)  # FastAPI usa threads; acesso serializado pelo GIL + commit curto
        self.con.executescript(_SCHEMA)
        sal = self._meta("sal")
        if sal is None:
            novo = novo_sal()
            self._chave = os.urandom(32)
            kek = derivar_chave(senha, novo)
            self._set_meta("sal", novo.hex())
            self._set_meta("dek_senha", cifrar(kek, self._chave.hex()))
            self._set_meta("verif", cifrar(self._chave, "ok"))
            self.con.commit()
            return
        kek = derivar_chave(senha, bytes.fromhex(sal))
        envelope = self._meta("dek_senha")
        try:
            if envelope is None:
                # Perfil criado antes do envelope: a chave derivada da senha era a própria chave
                # dos dados. Mantém-na como DEK (nada é recifrado) e passa a usar o envelope.
                self._chave = kek
                decifrar(kek, self._meta("verif") or "")
                self._set_meta("dek_senha", cifrar(kek, kek.hex()))
                self.con.commit()
            else:
                self._chave = bytes.fromhex(decifrar(kek, envelope))
        except Exception as e:
            raise SenhaIncorreta from e

    # --- metadados e envelopes ----------------------------------------------------------
    def _meta(self, k: str) -> str | None:
        row = self.con.execute("SELECT v FROM meta WHERE k=?", (k,)).fetchone()
        return row[0] if row else None

    def _set_meta(self, k: str, v: str) -> None:
        self.con.execute("INSERT OR REPLACE INTO meta VALUES (?, ?)", (k, v))

    def _envelope_senha(self, nova_senha: str) -> None:
        sal = novo_sal()
        self._set_meta("sal", sal.hex())
        self._set_meta("dek_senha", cifrar(derivar_chave(nova_senha, sal), self._chave.hex()))

    def alterar_senha(self, nova_senha: str, *, agente: str = "usuario") -> None:
        self._envelope_senha(nova_senha)
        self._log(agente, "alterar_senha", "perfil")
        self.con.commit()

    def configurar_recuperacao(self, email_mascarado: str | None = None, *, agente: str = "usuario") -> str:
        """Gera uma chave de recuperação NOVA (a anterior deixa de valer) e a devolve uma única vez."""
        chave = nova_chave_recuperacao()
        sal = novo_sal()
        kek = derivar_chave(normalizar_chave_recuperacao(chave), sal)
        self._set_meta("rec_sal", sal.hex())
        self._set_meta("dek_rec", cifrar(kek, self._chave.hex()))
        if email_mascarado is not None:
            self._set_meta("rec_email", email_mascarado)
        self._log(agente, "configurar_recuperacao", "perfil")
        self.con.commit()
        return chave

    @classmethod
    def recuperar(cls, caminho: Path | str, chave_recuperacao: str, nova_senha: str) -> Armazenamento:
        """Abre o perfil com a chave de recuperação e define uma nova senha. A chave usada é
        consumida: quem chama deve gerar outra com configurar_recuperacao()."""
        con = sqlite3.connect(caminho, check_same_thread=False)
        try:
            rows = dict(con.execute("SELECT k, v FROM meta WHERE k IN ('rec_sal','dek_rec')").fetchall())
        except sqlite3.Error:
            rows = {}
        if len(rows) != 2 or not chave_recuperacao_valida(chave_recuperacao):
            con.close()
            raise ChaveRecuperacaoInvalida
        kek = derivar_chave(normalizar_chave_recuperacao(chave_recuperacao), bytes.fromhex(rows["rec_sal"]))
        try:
            dek = bytes.fromhex(decifrar(kek, rows["dek_rec"]))
        except Exception as e:
            con.close()
            raise ChaveRecuperacaoInvalida from e
        obj = cls.__new__(cls)
        obj.con, obj._chave = con, dek
        obj._envelope_senha(nova_senha)
        obj._log("usuario", "recuperar_senha", "perfil")
        con.commit()
        return obj

    @staticmethod
    def info_recuperacao(caminho: Path | str) -> dict:
        """Lê só metadados não sensíveis, sem senha: serve para a tela de bloqueio."""
        vazio = {"ativa": False, "email": None}
        if not Path(caminho).exists():
            return vazio
        con = sqlite3.connect(caminho)
        try:
            m = dict(con.execute("SELECT k, v FROM meta").fetchall())
        except sqlite3.Error:
            return vazio
        finally:
            con.close()
        return {"ativa": "dek_rec" in m, "email": m.get("rec_email")}

    def _log(self, agente: str, operacao: str, chave: str) -> None:
        self.con.execute(
            "INSERT INTO auditoria (quando, agente, operacao, chave) VALUES (?,?,?,?)",
            (datetime.now(UTC).isoformat(), agente, operacao, chave),
        )

    def gravar(self, exercicio: int, chave: str, valor: object, *, agente: str, origem: str) -> None:
        self.con.execute(
            "INSERT OR REPLACE INTO respostas VALUES (?,?,?,?,?)",
            (exercicio, chave, cifrar(self._chave, json.dumps(valor)), origem,
             datetime.now(UTC).isoformat()),
        )
        self._log(agente, "gravar", chave)
        self.con.commit()

    def ler_tudo(self, exercicio: int) -> dict[str, object]:
        rows = self.con.execute(
            "SELECT chave, valor FROM respostas WHERE exercicio=?", (exercicio,)
        ).fetchall()
        return {c: json.loads(decifrar(self._chave, v)) for c, v in rows}

    def excluir_declaracao(self, exercicio: int, *, agente: str = "usuario") -> None:
        self.con.execute("DELETE FROM respostas WHERE exercicio=?", (exercicio,))
        self._log(agente, "excluir_declaracao", f"exercicio:{exercicio}")
        self.con.commit()
        self.con.execute("VACUUM")

    def trilha(self) -> list[tuple]:
        return self.con.execute("SELECT quando, agente, operacao, chave FROM auditoria").fetchall()


    def registrar_documento(self, sha256: str, arquivo: str, dados: dict, *, agente: str) -> bool:
        """False se já existia (duplicata): nada é gravado de novo."""
        if self.con.execute("SELECT 1 FROM documentos WHERE sha256=?", (sha256,)).fetchone():
            return False
        self.con.execute(
            "INSERT INTO documentos VALUES (?,?,?,0,?)",
            (sha256, cifrar(self._chave, arquivo), cifrar(self._chave, json.dumps(dados)),
             datetime.now(UTC).isoformat()),
        )
        self._log(agente, "registrar_documento", sha256[:12])
        self.con.commit()
        return True

    def listar_documentos(self) -> list[dict]:
        rows = self.con.execute("SELECT sha256, arquivo, dados, confirmado FROM documentos").fetchall()
        return [{"sha256": h, "arquivo": decifrar(self._chave, a),
                 "dados": json.loads(decifrar(self._chave, d)), "confirmado": bool(c)}
                for h, a, d, c in rows]

    def confirmar_documento(self, sha256: str, *, agente: str = "usuario") -> bool:
        cur = self.con.execute("UPDATE documentos SET confirmado=1 WHERE sha256=?", (sha256,))
        self._log(agente, "confirmar_documento", sha256[:12])
        self.con.commit()
        return cur.rowcount > 0
