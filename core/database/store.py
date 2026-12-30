"""Armazenamento local SQLite. Dados fiscais cifrados; toda alteração gera trilha de auditoria.

A trilha registra QUEM alterou, QUAL chave e QUANDO — nunca o valor (logs sem dados sensíveis).
"""
from __future__ import annotations

import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from core.security.crypto import cifrar, decifrar, derivar_chave, novo_sal

_SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS respostas (
  exercicio INTEGER NOT NULL, chave TEXT NOT NULL, valor TEXT NOT NULL,
  origem TEXT NOT NULL, atualizado_em TEXT NOT NULL, PRIMARY KEY (exercicio, chave));
CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, agente TEXT NOT NULL,
  operacao TEXT NOT NULL, chave TEXT NOT NULL);
"""


class SenhaIncorreta(Exception):
    pass


class Armazenamento:
    def __init__(self, caminho: Path | str, senha: str) -> None:
        self.con = sqlite3.connect(caminho, check_same_thread=False)  # FastAPI usa threads; acesso serializado pelo GIL + commit curto
        self.con.executescript(_SCHEMA)
        row = self.con.execute("SELECT v FROM meta WHERE k='sal'").fetchone()
        if row is None:
            sal = novo_sal()
            self._chave = derivar_chave(senha, sal)
            self.con.execute("INSERT INTO meta VALUES ('sal', ?)", (sal.hex(),))
            self.con.execute("INSERT INTO meta VALUES ('verif', ?)", (cifrar(self._chave, "ok"),))
            self.con.commit()
        else:
            self._chave = derivar_chave(senha, bytes.fromhex(row[0]))
            verif = self.con.execute("SELECT v FROM meta WHERE k='verif'").fetchone()[0]
            try:
                decifrar(self._chave, verif)
            except Exception as e:
                raise SenhaIncorreta from e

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
