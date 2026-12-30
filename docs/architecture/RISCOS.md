# Riscos

- **Regras de 2027 não publicadas**: valores (isenção, tabela, prazos) só entram após texto oficial. Mitigação: status PENDENTE + bloqueio no registro.
- **Alucinação da IA em tema fiscal**: respostas ancoradas em regra validada/fonte; sem fonte, a IA diz que não sabe.
- **Prompt injection via documentos**: tratar como dado; sem ferramentas acionáveis por conteúdo de documento; saída validada por schema.
- **OCR incorreto**: nunca verdade automática; confirmação humana; registro de origem e confiança.
- **Vazamento de dados**: local por padrão, criptografia, logs sem dados fiscais, sem telemetria.
- **Confusão com produto oficial**: aviso fixo na UI e documentação.
- **Ambiente (8 GB RAM)**: modelos locais pequenos (≤3B quantizados) e lentos; interface deve funcionar sem IA (fluxo determinístico).
- **Toolchain ausente**: Rust, MSVC Build Tools, Tesseract e Ollama não estão instalados.
