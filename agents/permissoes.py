"""Matriz de permissões dos agentes sobre a base central. Escrita sempre passa pelo Armazenamento (auditado)."""
PERMISSOES = {
    "entrevistador": {"ler": {"respostas"}, "escrever": {"respostas"}},
    "analista_documental": {"ler": {"documentos"}, "escrever": {"documentos"}},
    "analista_tributario": {"ler": {"regras", "respostas"}, "escrever": set()},
    "organizador_fiscal": {"ler": {"respostas", "documentos"}, "escrever": {"respostas"}},
    "auditor": {"ler": {"respostas", "documentos", "regras"}, "escrever": set()},
    "tutor_de_tela": {"ler": {"respostas", "documentos"}, "escrever": set()},
}


def pode(agente: str, acao: str, recurso: str) -> bool:
    return recurso in PERMISSOES.get(agente, {}).get(acao, set())
