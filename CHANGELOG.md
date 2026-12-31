# Changelog

## [Não lançado]
- Links agora abrem no navegador do Windows (plugin opener do Tauri), só para sites gov.br; qualquer outro endereço é bloqueado e a janela do app nunca navega para fora. CSP libera fontes embutidas.
- Assistente de dúvidas (chatbot) com conversa, ciente do andamento da declaração, base curada de 26 respostas, IA local opcional, CPF/CNPJ mascarados e links só da lista oficial.
- Tutor: anexar, arrastar ou colar print da tela (OCR local, imagem não guardada), com marcação do campo com erro. Corrigido o OCR por palavras, que retornava vazio sem `configs/tsv`.
- Visual novo: identidade própria (marca, ícone, fontes embutidas Atkinson Hyperlegible e Bricolage Grotesque), cartões com ícones, tema claro e escuro, estados com texto e forma, alvos de toque maiores. README, SECURITY e avisos de terceiros prontos para publicação.
- "Redefinir tudo": apaga o perfil deste computador (senha, dados e chave de recuperação) com confirmação digitada, mesmo com o perfil bloqueado. Saída para quem perdeu senha e chave.
- Recuperação de senha por e-mail: chave de recuperação (160 bits) que reabre o perfil sem perder dados, enviada ao e-mail do usuário pelo SMTP dele. Perfis antigos migram sozinhos ao desbloquear.
- Estrutura do repositório, motor de regras versionadas (2027 pendente), documentação de arquitetura.
- Backend local, entrevista condicional, frontend inicial, leitura de PDF com proposta e deduplicação.
