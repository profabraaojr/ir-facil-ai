# Instalação

## Usuário final (Windows)
1. Baixe o instalador `.exe` na página de Releases do projeto.
2. Instale o **Ollama** (https://ollama.com) e rode `ollama pull qwen2.5:3b` para ter a IA local (opcional: sem ele o app funciona em modo "fontes oficiais").
3. Instale o **Tesseract OCR** (necessário para ler imagens e para o tutor analisar prints) (UB Mannheim) e coloque `por.traineddata` em `%LOCALAPPDATA%\IRFacilAI\tessdata` para ler imagens e PDFs digitalizados.
4. Abra o IR Fácil AI e crie sua senha local. Ative a recuperação por e-mail quando o app oferecer. Se perder senha e chave, "Redefinir tudo" apaga o perfil deste computador e recomeça do zero (não há como recuperar os dados antigos).

## Desenvolvedor
Requisitos: Python 3.12, Node 22+, Rust (MSVC) e VS Build Tools (C++).
```
python -m venv .venv && .venv\Scripts\pip install -e . fastapi uvicorn httpx cryptography pymupdf pillow defusedxml openpyxl uiautomation pytest ruff
cd app/frontend && npm ci && npm run build
scripts\build_backend.ps1          # gera o sidecar
cd app/desktop && ..\frontend\node_modules\.bin\tauri build
```
Testes: `pytest`, `npm test` (frontend), `npx playwright test` (tests/e2e).
Demonstração: `python scripts/gerar_demo.py` cria PDFs fictícios em `demo/`.
