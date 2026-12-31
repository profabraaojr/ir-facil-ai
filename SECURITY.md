# Segurança

## Como reportar uma vulnerabilidade
Use o relato privado do GitHub: na página do repositório, aba **Security → Report a vulnerability**. Assim a falha não fica pública antes de ser corrigida.

- Descreva o que acontece, como reproduzir e a versão do app.
- **Nunca anexe documentos fiscais reais, senhas ou chaves de recuperação.** Use dados fictícios.
- Respondemos assim que possível; este é um projeto voluntário e sem prazo garantido.

## O que o projeto faz pela sua segurança
- Dados fiscais cifrados em repouso (AES-256-GCM). A senha nunca é gravada.
- Recuperação opcional por chave de 160 bits; sem a senha e sem a chave, ninguém recupera os dados.
- API local só em 127.0.0.1 com token de sessão. Nenhuma telemetria.
- Detalhes em `docs/security/SEGURANCA.md` e `PRIVACY.md`.

## Limites conhecidos
- O instalador ainda não é assinado digitalmente: o Windows SmartScreen pode avisar na primeira execução. Confira o hash em `SHA256.txt` da release.
