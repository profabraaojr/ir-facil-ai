# Segurança
- API só em 127.0.0.1 com token aleatório por execução; todas as rotas exigem token (teste automático).
- Dados fiscais cifrados em repouso (AES-256-GCM, chave via scrypt da senha; senha nunca gravada).
- Trilha de auditoria registra agente, operação e chave, nunca valores.
- Documentos = dados hostis: limites de tamanho/páginas, XML via defusedxml, planilhas sem avaliar fórmulas, texto de documento delimitado e neutralizado antes do modelo, links fora da lista oficial removidos da resposta.
- Pastas: só as autorizadas; raiz do disco e pastas do sistema são recusadas; symlinks para fora são bloqueados.
- Tutor de tela: consentimento revogável, sem ações (sem clicar/digitar/enviar), telas sensíveis ignoradas, imagens só em diretório temporário apagado.
- Sem telemetria. Provedor de IA externo exige consentimento explícito (`provedor_externo_permitido`).
Limitações conhecidas: ver PROJECT_STATUS.md.

## Vulnerabilidades conhecidas aceitas
- CVE-2026-137940 (Pillow 13.0.0, `ImageMath`): sem versão corrigida em 2026-12-30. O projeto não usa `ImageMath` (só `ImageGrab` e gravação de PNG). Ignorada no CI de forma explícita; reavaliar a cada atualização do Pillow.
