# Política de Privacidade e tratamento de dados (LGPD)

Projeto independente e open source, sem vínculo com a Receita Federal do Brasil.

- **Controlador**: o próprio usuário; o app roda no computador dele. Os mantenedores não recebem dados.
- **Dados tratados**: respostas da entrevista, dados extraídos de documentos que você autorizar, trilha de operações.
- **Finalidade**: ajudar a organizar informações para a sua declaração. Base legal: consentimento (art. 7º, I).
- **Armazenamento**: SQLite local cifrado (`%LOCALAPPDATA%\IRFacilAI`). Sem nuvem.
- **IA**: processada localmente (Ollama). Provedores externos só com consentimento explícito e por ação.
- **Telemetria**: nenhuma. Logs não contêm dados fiscais.
- **Direitos**: acesso e exclusão — a tela "Configurações e privacidade" apaga os dados da declaração e "Redefinir tudo" apaga o perfil inteiro (também disponível na tela de senha); apagar a pasta acima remove tudo.
- **Compartilhamento**: nenhum. Não transmitimos declarações.
- **Recuperação de senha (opcional)**: se você ativar, o app gera uma chave de recuperação e pode enviá-la ao seu e-mail usando o servidor SMTP que você informar. O envio sai direto do seu computador para o seu provedor; nenhum servidor do projeto participa. Só a chave e o aviso são enviados, nunca dados fiscais. O e-mail e a senha de app ficam cifrados no perfil.
