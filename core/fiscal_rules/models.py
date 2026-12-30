"""Modelo de regra tributária versionada por exercício fiscal."""
from __future__ import annotations

from datetime import date
from enum import StrEnum

from pydantic import BaseModel, Field, HttpUrl, model_validator


class StatusValidacao(StrEnum):
    PENDENTE_CONFIRMACAO = "PENDENTE_DE_CONFIRMACAO"  # fonte oficial ainda não publicada
    VALIDADA = "VALIDADA"  # conferida com texto oficial citado em `fonte_oficial`


class Regra(BaseModel, frozen=True):
    id: str = Field(pattern=r"^IRPF-\d{4}-[A-Z0-9_]+$")
    exercicio: int
    ano_calendario: int
    descricao: str
    fonte_oficial: HttpUrl | None = None
    data_publicacao: date | None = None
    data_ultima_verificacao: date
    status: StatusValidacao
    testes: tuple[str, ...] = ()  # ids de testes pytest que cobrem a regra
    parametros: dict[str, float | int | str] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _coerencia(self) -> Regra:
        if self.ano_calendario != self.exercicio - 1:
            raise ValueError("ano-calendário deve ser exercício - 1")
        if not self.id.startswith(f"IRPF-{self.exercicio}-"):
            raise ValueError("id da regra não pertence ao exercício informado")
        if self.status is StatusValidacao.VALIDADA:
            if not (self.fonte_oficial and self.data_publicacao and self.testes):
                raise ValueError("regra VALIDADA exige fonte, data de publicação e testes")
            if self.parametros == {}:
                raise ValueError("regra VALIDADA exige parâmetros")
        elif self.parametros:
            raise ValueError("regra pendente não pode carregar valores numéricos")
        return self
