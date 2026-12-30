# Arquitetura — IR Fácil AI

Projeto independente e open source. Sem vínculo institucional com a Receita Federal do Brasil.

## Camadas
- **Desktop (Tauri)**: janela nativa, captura de tela autorizada, instaladores. Requer Rust + MSVC (ver riscos).
- **Frontend (React + TS + Vite + Tailwind)**: interface guiada por perguntas, acessível.
- **Backend local (FastAPI, só 127.0.0.1, token por sessão)**: expõe `core` e `agents` ao frontend.
- **core/**: regras fiscais versionadas, banco SQLite, segurança, processamento de documentos, validação.
- **agents/**: 6 agentes lógicos; só alteram dados via camada de repositório que grava trilha de auditoria.
- **knowledge/**: fontes oficiais citadas e índice RAG local.

## Decisões
1. Regras por exercício em módulos separados (`core/fiscal_rules/exNNNN.py`); registro recusa mistura.
2. Regra só é aplicável se `VALIDADA` (fonte oficial + data + testes + parâmetros). Caso contrário, `PENDENTE_DE_CONFIRMACAO`.
3. IA é consultiva: nunca preenche campo ausente; toda extração vira "proposta" até confirmação humana.
4. Documentos = dados não confiáveis: texto extraído entra no modelo apenas como dado delimitado, sem acesso a ferramentas por conta dele.
5. Provedor de modelo por interface (`LLMProvider`); padrão Ollama local; externo só com consentimento explícito.
6. Criptografia em repouso: campos sensíveis com AES-GCM (chave derivada de senha local via scrypt, ou DPAPI/keyring).
7. Tutor de tela: UI Automation do Windows primeiro, OCR como complemento; começa em modo orientação; nunca transmite, nunca toca em CAPTCHA/certificado/senha.

## Estado das regras 2027
Em 2026-12-30 a instrução normativa do IRPF 2027 não foi publicada: todas as regras numéricas estão PENDENTES.
