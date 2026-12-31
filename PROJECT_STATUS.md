# PROJECT_STATUS (atualizado em 2026-12-30)

## Etapas concluídas
- Etapa 1 — diagnóstico e planejamento (docs/architecture).
## Em andamento
- (atualização 2026-12-30) Tauri compila (cargo check); OCR (Tesseract+por), endpoints de documentos e auditor prontos: 33 testes pytest.
- Etapa 2 — falta Tauri (aguardando Build Tools/Windows SDK).
- Etapa 4 — PDF digital feito; OCR de imagens, DOCX/XLSX/CSV pendentes.
## Implementado e testado (22 testes pytest + 1 Vitest, ruff limpo, build Vite OK)
- Regras versionadas por exercício; 2027 todas PENDENTES (IN da Receita não publicada).
- SQLite com campos cifrados (AES-GCM/scrypt), trilha de auditoria sem valores, exclusão da declaração.
- Entrevista condicional (15 perguntas, dados em agents/interviewer/flow.py) + API FastAPI com token.
- Frontend: tela inicial com 6 caminhos, progresso, aviso de independência, entrevista.
- Leitura de PDF: classificação, CPF mascarado, ano, valores, CNPJ, confiança, deduplicação por hash,
  detecção de prompt injection, pastas autorizadas. Resultado é sempre proposta não confirmada.
## Pendente
- Telas de documentos e auditoria no frontend, DOCX/XLSX, LLM/RAG/agentes, tutor de tela, instalador, demo sintética.
  auditoria verde/amarelo/vermelho, CI, instaladores, demo sintética.
## Erros/limitações
- IN do IRPF 2027 não publicada. 8 GB de RAM limitam modelos locais. Nenhum modelo Ollama baixado ainda.
## Dependências
- Python: pydantic, fastapi, uvicorn, httpx, cryptography, pymupdf, pytest, ruff.
- Node: react 19, vite, tailwind 4, vitest, testing-library. Sistema: Rust, Tesseract 5.4, Ollama, VS Build Tools.
## Próximas atividades
- Tauri; endpoints de documentos; OCR; agentes; auditoria.

## Atualização — telas e integração desktop (2026-12-30)
- Perfil bloqueado até senha (mín. 8 caracteres, scrypt; senha nunca gravada); freio de 1 s em senha errada.
- Frontend: telas de desbloqueio, documentos (autorizar pasta, ler, confirmar) e pendências (verde/amarelo/vermelho).
- Tauri: inicia a API local com token aleatório e a encerra ao sair (`cargo check` OK; janela ainda não aberta nem instalador gerado).
- Testes: 35 pytest, 2 Vitest, 1 Playwright e2e (fluxo real backend + frontend) passando.
- Pendente: sidecar empacotado (PyInstaller) para instalador, DOCX/XLSX, LLM/RAG/agentes, tutor de tela, orientações com links oficiais, auditoria de segurança.

## Estado final desta rodada (2026-12-30)
- Concluído e testado: IA local (Ollama qwen2.5:3b, testada de verdade), RAG TF-IDF, 10 links oficiais verificados (knowledge/official_sources/links.json), guias, 6 agentes com matriz de permissões, tutor de tela (consentimento, UI Automation + OCR, sem ações), DOCX/XLSX seguros, guarda de pastas, telas (orientações, tutor, privacidade), sidecar PyInstaller, instalador NSIS (101 MB) gerado.
- Testes: 69 pytest (1 pulado: symlink exige privilégio), 2 Vitest, 1 Playwright e2e. pip-audit e npm audit sem vulnerabilidades (exceto o pip, atualizado).
- NÃO verificado: instalação do .exe e janela Tauri aberta; tutor de tela contra o programa oficial real da Receita (nomes de fichas vêm de conhecimento geral, conferir com o programa); CI no GitHub ainda não observado; escrita de OCR depende de por.traineddata local.
- Regras fiscais 2027: todas PENDENTES até a Receita publicar a instrução normativa. Não ativar sem fonte oficial.
- Pendências: Release com instalador, ícone/identidade visual próprios, tutor com destaque visual na tela (overlay), validar regras 2027, revisão jurídica da política de privacidade, definir canal de segurança em SECURITY.md.

## Atualização 2026-12-30 (correções do instalador)

- Corrigido: a interface agora tenta falar com a API local por até 90 s ("Iniciando o programa local…").
- Corrigido: ao fechar a janela, nenhum processo `irfacil-backend` permanece (taskkill na saída + vigia do processo pai).
- Verificado no app instalado: fechamento normal deixa 0 processos; encerramento forçado do app também deixa 0 (vigia).
- Release `v0.1.0` (pré-lançamento) atualizada com o instalador corrigido e novo `SHA256.txt`.
- Ainda não verificado: instalação em máquina limpa; tutor contra o programa real da Receita.

## Atualização 2026-12-30 (recuperação de senha por e-mail)
- Implementado: chave de dados (DEK) aleatória com dois envelopes (senha e chave de recuperação); migração automática de perfis antigos (sem recifrar). Endpoints `/recuperacao/configurar` e `/perfil/recuperar`; envio por SMTP do usuário (`core/security/email_recuperacao.py`); telas "Esqueci minha senha", configuração (após criar o perfil, em Configurações e banner) e chave exibida uma vez.
- Testes: 78 pytest (inclui migração de perfil legado, chave errada/antiga, SMTP falso com TLS, segredo não vaza), 5 Vitest, e2e de criação de perfil. `IRFACIL_PORT` permite rodar o e2e sem conflitar com o app instalado.
- NÃO verificado: envio real por Gmail/Outlook (só SMTP simulado); instalador ainda não regenerado com esta mudança (app instalado continua na versão anterior até novo build).

- Adicionado "Redefinir tudo" (POST /perfil/redefinir, confirmação APAGAR, 409 se o arquivo estiver em uso): 82 pytest, 6 Vitest. Não existe reset remoto: o app é local, cada computador redefine o próprio perfil.

## Atualização 2026-12-30 (visual e preparação para publicar)
- Redesenho visual completo (index.css com tokens, Icones.tsx, tema escuro, ícone do Tauri trocado). 7 Vitest, e2e e tsc passando. Varredura de segredos e dados pessoais: limpa (árvore e histórico).
- Pendente para publicar: confirmação do usuário para commit/push, tornar o repositório público, ativar relato privado de vulnerabilidades, atualizar a release v0.1.0 com o instalador novo. Revisão jurídica da privacidade continua pendente.

## Atualização 2026-12-30 (chatbot e print no tutor)
- Chatbot `/chat` (agents/chat.py): regras próprias (próximo passo, pendências), base `knowledge/faq.json` (26 itens, sem valores de 2027), IA local opcional; histórico só no app; CPF/CNPJ mascarados. Botão flutuante "Dúvidas?" + cartão no menu + "Não entendi esta pergunta" na entrevista.
- Tutor: `/tutor/orientar-imagem` (print anexado/colado/arrastado, OCR local, sem guardar). `llm=False` em criar_app desliga a IA nos testes (o PC tem Ollama).
- Testes: 98 pytest, 10 Vitest, e2e. IA real (qwen2.5:3b) testada: não inventou valores e resistiu a injeção; ~10 s por resposta.
- Pendente: commit/push e release com este instalador (aguardando confirmação).

- Links no app (2026-12-30): `target=_blank` não abre nada no Tauri; adicionado tauri-plugin-opener com permissão só para https://*.gov.br e tratador de cliques em src/links.ts (14 Vitest). NÃO verificado na janela real: o app instalado do usuário ocupava a porta 8765 durante o teste; script em scratchpad `janela.py` (uiautomation) fica para rodar com o app fechado.
