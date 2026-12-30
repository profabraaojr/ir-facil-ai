"""Registro de regras: nunca mistura exercícios e só entrega regras validadas."""
from __future__ import annotations

from .models import Regra, StatusValidacao


class RegraNaoValidada(LookupError):
    pass


class RegistroRegras:
    def __init__(self, exercicio: int, regras: list[Regra]) -> None:
        for r in regras:
            if r.exercicio != exercicio:
                raise ValueError(f"{r.id} é do exercício {r.exercicio}, não de {exercicio}")
        ids = [r.id for r in regras]
        if len(ids) != len(set(ids)):
            raise ValueError("ids de regra duplicados")
        self.exercicio = exercicio
        self._regras = {r.id: r for r in regras}

    def todas(self) -> list[Regra]:
        return list(self._regras.values())

    def pendentes(self) -> list[Regra]:
        return [r for r in self._regras.values() if r.status is not StatusValidacao.VALIDADA]

    def obter_validada(self, regra_id: str) -> Regra:
        """Único caminho para usar uma regra em cálculo/auditoria."""
        regra = self._regras[regra_id]
        if regra.status is not StatusValidacao.VALIDADA:
            raise RegraNaoValidada(f"{regra_id} está {regra.status.value}: não pode ser aplicada")
        return regra
