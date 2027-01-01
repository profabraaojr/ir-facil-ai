# IR Fácil AI: versão para celular

App PWA (instalável no Android pelo navegador) que guarda tudo **só no aparelho**, cifrado.

## O que tem
- Criação de perfil com senha de 12 caracteres. A senha não é guardada.
- Entrevista de 15 perguntas, na mesma ordem e com as mesmas regras condicionais do desktop (`agents/interviewer/flow.py`).
- Lista de documentos a reunir.
- Backup cifrado (`.irfbk`), com senha própria. Importação substitui o perfil do aparelho.
- Exportação em JSON (sem cifra, com aviso) e "Apagar tudo" com confirmação.

## O que não tem (ainda)
- Leitura automática de PDFs, imagens e planilhas, e o tutor de tela: dependem de recursos do computador.
- IA local (Ollama): não roda no celular.
- Cálculo de imposto: as regras de 2027 ainda estão pendentes.
- Recuperação por e-mail: não existe no celular. Sem senha e sem backup, os dados se perdem.

## Rodar no computador
    npm install
    npm test        # criptografia, backup e entrevista
    npm run build   # gera dist/ para publicar em HTTPS

## Instalar no celular
1. Publique `dist/` em um endereço HTTPS (ainda não há endereço definido).
2. No Android, abra o endereço no Chrome e escolha "Adicionar à tela inicial".

## Transformar em APK (próximo passo, não feito)
Use Capacitor (`npx cap init` e `npx cap add android`) com o Android Studio. Não gerei o APK nem testei em aparelho real. Antes de distribuir, é preciso assinar o app e publicar um hash verificável.

## Segurança
- PBKDF2-SHA256 com 600 mil iterações, AES-GCM 256 bits (Web Crypto).
- Chave dos dados aleatória, protegida pela senha; trocar a senha não recifra os dados.
- Atraso crescente após senha errada (1 s, 2 s, 4 s... até 60 s).
- Limite real: quem roubar o aparelho desbloqueado ou o arquivo de backup e souber a senha abre os dados. O atraso só dificulta tentativas em série.
