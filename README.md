# IR Fácil AI

> Projeto independente e open source. Não possui vínculo institucional com a Receita Federal do Brasil.

Assistente para Windows que ajuda você a **organizar as informações e os documentos** do Imposto de Renda (IRPF 2027, ano-calendário 2026). Tudo roda no seu computador: sem conta, sem nuvem, sem telemetria.

![Tela inicial](docs/imagens/inicio-claro.png)

## O que ele faz
- **Entrevista simples**: perguntas uma de cada vez, explicando por que cada uma importa e qual documento você vai precisar.
- **Organiza seus documentos**: lê PDFs, imagens, DOCX e planilhas das pastas que *você* autorizar e propõe os dados. Nada é aceito sem a sua confirmação.
- **Pendências em verde, amarelo e vermelho**: mostra o que falta e o que merece atenção.
- **Assistente de dúvidas (chatbot)**: botão "Dúvidas?" em todas as telas. Explica termos, diz onde conseguir cada documento e orienta o próximo passo com base no ponto em que você está. Funciona sem IA (base curada) e fica mais detalhado com o Ollama local. Nunca inventa valores nem prazos de 2027.
- **Orientações com links oficiais**: onde conseguir cada informe e como declarar.
- **Tutor de tela**: olha a janela do programa da Receita (ou um **print que você anexar, arrastar ou colar com Ctrl+V**) e explica o próximo passo. Não clica nem digita nada.
- **IA local opcional** (Ollama): responde dúvidas a partir de fontes oficiais, sem enviar nada para a internet.

| Modo escuro | Celular / janela estreita |
|---|---|
| ![Modo escuro](docs/imagens/inicio-escuro.png) | ![Janela estreita](docs/imagens/celular.png) |

## Privacidade e segurança
- Dados cifrados no seu computador (AES-256-GCM). A senha nunca é gravada.
- **Esqueceu a senha?** Ative a recuperação por e-mail: o app gera uma chave de recuperação e pode enviá-la ao *seu* e-mail pelo *seu* servidor SMTP. Sem a senha e sem a chave, ninguém recupera os dados; há também "Redefinir tudo" para recomeçar do zero.
- Detalhes: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md) e [docs/security/SEGURANCA.md](docs/security/SEGURANCA.md).

## Instalar
1. Baixe o instalador `.exe` em **Releases** e confira o hash em `SHA256.txt`.
2. O Windows pode mostrar um aviso do SmartScreen (o instalador ainda não é assinado): clique em *Mais informações → Executar assim mesmo*, depois de conferir o hash.
3. Opcional: instale o [Ollama](https://ollama.com) (`ollama pull qwen2.5:3b`) e o Tesseract OCR para ler imagens. Veja [docs/installation/INSTALACAO.md](docs/installation/INSTALACAO.md).

## Aviso importante
Esta ferramenta é uma ajuda e **não garante** que a declaração esteja livre de erros ou de fiscalização. As regras de 2027 só serão ativadas após a publicação oficial da Receita. Confira sempre com os documentos originais e com o programa oficial.

## Desenvolvimento
Python 3.12 (FastAPI), React + Tailwind, Tauri. Veja a seção "Desenvolvedor" em [docs/installation/INSTALACAO.md](docs/installation/INSTALACAO.md) e [CONTRIBUTING.md](CONTRIBUTING.md). Estado do projeto: [PROJECT_STATUS.md](PROJECT_STATUS.md). Licença: AGPL-3.0.
