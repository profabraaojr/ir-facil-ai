"""Gera documentos 100% FICTÍCIOS para demonstração (nenhum dado real)."""
from pathlib import Path

import pymupdf

SAIDA = Path(__file__).resolve().parents[1] / "demo"
INFORME = """DOCUMENTO FICTÍCIO PARA DEMONSTRAÇÃO - NÃO É REAL
Comprovante de Rendimentos Pagos e de Imposto sobre a Renda
Ano-calendário 2026
CNPJ da fonte pagadora: 11.222.333/0001-81
CPF: 123.456.789-09
Rendimentos tributáveis: R$ 48.000,00
"""
BANCO = """DOCUMENTO FICTÍCIO PARA DEMONSTRAÇÃO - NÃO É REAL
Informe de Rendimentos Financeiros
Ano-calendário 2026
CNPJ: 99.888.777/0001-66
CPF: 123.456.789-09
Rendimentos de poupança: R$ 1.250,00
"""

if __name__ == "__main__":
    SAIDA.mkdir(exist_ok=True)
    for nome, texto in (("informe_empresa_ficticia.pdf", INFORME), ("informe_banco_ficticio.pdf", BANCO)):
        d = pymupdf.open()
        d.new_page().insert_text((50, 72), texto, fontsize=9)
        d.save(SAIDA / nome)
        d.close()
    print("Demo gerada em", SAIDA)
