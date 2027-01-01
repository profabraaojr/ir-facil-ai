# Changelog

## [Não lançado]
### Adicionado
- App para celular em `app/mobile` (PWA instalável, dados só no aparelho): criação de perfil com senha de 12 caracteres, entrevista de 15 perguntas (mesma ordem e regras do desktop), documentos a reunir, backup cifrado (`.irfbk`, com senha própria), importação de backup, exportação JSON e apagar tudo.
- Revisão técnico-jurídica (`docs/legal/REVISAO_JURIDICA.md`), Termos de Uso (`TERMOS.md`) e Política de Privacidade reescrita (LGPD).
- Aceite obrigatório dos Termos e da Política no primeiro uso e a cada nova versão dos textos, registrado no perfil cifrado.
- Consentimento específico para dados sensíveis (saúde) antes de ler documentos; o servidor local recusa a leitura sem ele (HTTP 428).
- "Exportar meus dados (JSON)" (portabilidade, LGPD art. 18) e leitura dos textos legais dentro do app.
- Textos das licenças das fontes (SIL OFL) em `docs/licencas/`.

### Corrigido
- Auditoria de segurança: o token da API não é mais impresso no terminal; tentativas erradas de senha ganham atraso crescente (1, 2, 4... até 60 s); senhas novas e trocadas exigem 12 caracteres (perfis antigos com 8 continuam abrindo).
- Links agora abrem no navegador do Windows (plugin opener do Tauri), só para sites gov.br; qualquer outro endereço é bloqueado e a janela do app nunca navega para fora. CSP libera fontes embutidas.
- Assistente de dúvidas (chatbot) com conversa, ciente do andamento da declaração, base curada de 26 respostas, IA local opcional, CPF/CNPJ mascarados e links só da lista oficial.
- Tutor: anexar, arrastar ou colar print da tela (OCR local, imagem não guardada), com marcação do campo com erro. Corrigido o OCR por palavras, que retornava vazio sem `configs/tsv`.
- Visual novo: identidade própria (marca, ícone, fontes embutidas Atkinson Hyperlegible e Bricolage Grotesque), cartões com ícones, tema claro e escuro, estados com texto e forma, alvos de toque maiores. README, SECURITY e avisos de terceiros prontos para publicação.
- "Redefinir tudo": apaga o perfil deste computador (senha, dados e chave de recuperação) com confirmação digitada, mesmo com o perfil bloqueado. Saída para quem perdeu senha e chave.
- Recuperação de senha por e-mail: chave de recuperação (160 bits) que reabre o perfil sem perder dados, enviada ao e-mail do usuário pelo SMTP dele. Perfis antigos migram sozinhos ao desbloquear.
- Estrutura do repositório, motor de regras versionadas (2027 pendente), documentação de arquitetura.
- Backend local, entrevista condicional, frontend inicial, leitura de PDF com proposta e deduplicação.
