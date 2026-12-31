# Revisão técnico-jurídica (LGPD e licenças)

**Data:** 2026-12-30 · **Escopo:** política de privacidade, termos, fluxos de dados do app e licenças de terceiros.

> **Aviso:** esta é uma revisão técnica feita por quem desenvolveu o app, comparando o texto com o que o código realmente faz e com a LGPD. **Não é parecer jurídico** e não substitui a análise de um advogado. A seção 3 lista o que precisa de um profissional.

## 1. Método
1. Lista de todos os dados que o app lê, grava, envia ou exibe (leitura do código, não do texto da política).
2. Comparação com a política anterior (promessas × comportamento real).
3. Checagem contra a LGPD (Lei 13.709/2018): bases legais, dados sensíveis, crianças, direitos do art. 18, segurança, transferência.
4. Checagem de licenças dos componentes distribuídos no instalador.

## 2. Achados e o que foi feito
| # | Achado | Risco | Ação | Situação |
|---|---|---|---|---|
| 1 | O app lê recibos e despesas médicas (**dado sensível de saúde, art. 5º, II e 11**) sem consentimento específico e destacado | Alto | Tela de consentimento antes de ler qualquer documento; o servidor local recusa a leitura sem ele (HTTP 428); registro com data e versão | Corrigido |
| 2 | A política omitia: dependentes (inclusive menores), chat, tutor de tela, prints anexados, e-mail/SMTP da recuperação | Alto | Política reescrita com tabela de dados, local de armazenamento e ciclo de vida | Corrigido |
| 3 | A política dizia "provedores externos só com consentimento", mas **não existe provedor externo** no código (só um gancho desativado) | Médio | Texto corrigido: "não há provedor de IA externo" | Corrigido |
| 4 | Papéis na LGPD não explicados (quem é controlador) | Médio | Seção 2 da política: uso pessoal (art. 4º, I), mantenedores não tratam dados, e alerta para uso profissional por contadores | Corrigido |
| 5 | Direito à **portabilidade** (art. 18, V) sem funcionalidade | Médio | "Exportar meus dados" (JSON legível, sem senhas) | Corrigido |
| 6 | Não havia aceite de Termos nem registro de versão | Médio | Termos de Uso novos; aceite obrigatório no primeiro uso e a cada nova versão; registro no perfil | Corrigido |
| 7 | Fontes (SIL OFL) distribuídas sem o texto da licença | Baixo | Textos em `docs/licencas/` e citação nos avisos de terceiros | Corrigido |
| 8 | Falta de aviso claro de que não é consultoria nem envio de declaração | Médio | Termos (seções 2 e 3) e rodapé do app | Corrigido |
| 9 | Marcas: uso de "Receita Federal", "gov.br" e "IRPF" | Baixo | Uso apenas nominativo, com aviso de independência em todas as telas; sem logotipos nem cores oficiais; ícone próprio | Verificado, sem ação |
| 10 | AGPL-3.0 e PyMuPDF (AGPL) | Baixo | Compatível: o projeto é AGPL e o código-fonte é público | Verificado |
| 11 | Modelo `qwen2.5:3b` tem licença própria | Baixo | O projeto **não redistribui** o modelo; o usuário o baixa pelo Ollama | Verificado; revisar se um dia for empacotado |
| 12 | Encarregado (DPO, art. 41) | — | Não aplicável enquanto os mantenedores não tratarem dados pessoais | Registrado na política |

## 3. O que precisa de um advogado (não resolvi)
1. **Validar o conjunto** (Política e Termos) para o seu caso, principalmente a leitura do art. 4º, I (uso doméstico) e do art. 11 (consentimento para dados de saúde).
2. **Limitação de responsabilidade e Código de Defesa do Consumidor:** a cláusula de "sem garantia" é compatível com o consumo gratuito? Há limites que a lei não permite afastar.
3. **Responsabilidade por orientação fiscal:** confirmar que o texto e a interface não configuram atividade regulamentada (contabilidade/advocacia) e que os avisos bastam.
4. **Se um dia houver empresa, CNPJ, monetização, nuvem, suporte com acesso a dados ou provedor de IA externo:** tudo muda (controlador/operador, base legal, contratos, transferência internacional, encarregado, relatório de impacto).
5. **Foro e lei aplicável:** os Termos só citam "legislação brasileira"; um advogado pode indicar foro.
6. **Marca "IR Fácil":** fazer busca de anterioridade no INPI, porque o nome é genérico e pode haver registro de terceiros.
7. **Uso por contadores e escritórios:** se o projeto quiser prever isso, precisa de cláusulas de operador e de um contrato.
8. **Dados de menores** (dependentes): confirmar se a abordagem "informados pelo responsável" é suficiente.

## 4. Fora do escopo e ainda não verificado
- A exportação como download dentro da janela instalada (testada no código, não na janela real).
- O tutor de tela contra o programa oficial da Receita.
- Qualquer análise de conformidade fiscal (regras de 2027 pendentes).
