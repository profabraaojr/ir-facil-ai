# Política de Privacidade

**Versão 2026-12-30.** IR Fácil AI é um projeto independente e open source, sem vínculo com a Receita Federal do Brasil.

## Em resumo
- Seus dados ficam **só neste computador**, cifrados. Os mantenedores do projeto **não recebem, não veem e não guardam** nenhum dado seu.
- Não há conta, nuvem, anúncios nem telemetria.
- O app lê **dados sensíveis** (por exemplo, recibos médicos) apenas depois do seu consentimento específico.
- Você pode ver, exportar e apagar tudo, a qualquer momento, dentro do próprio app.

## 1. Quais dados o app trata
| Dado | De onde vem | Onde fica |
|---|---|---|
| Respostas da entrevista (ex.: se tem dependentes, aluguel, investimentos) | Você digita | Perfil local, cifrado |
| Dados extraídos de documentos que você autorizar (tipo, ano, valores, CNPJ da fonte, **CPF mascarado**) | Arquivos das pastas que você escolher | Perfil local, cifrado. O arquivo original **não é copiado** |
| **Dados sensíveis de saúde** (despesas médicas, planos de saúde, recibos) | Documentos que você autorizar | Perfil local, cifrado, só após seu consentimento específico |
| Dados de **dependentes**, inclusive crianças e adolescentes | Informados por você, como responsável | Perfil local, cifrado |
| Trilha de operações (quem, o quê, quando; nunca valores) | O próprio app | Perfil local |
| E-mail e dados de SMTP (só se você ativar a recuperação de senha) | Você digita | Perfil local, cifrado |
| Conversa com o assistente de dúvidas | Você digita | **Só na tela**; não é gravada. CPF/CNPJ digitados são mascarados antes de qualquer uso |
| Tela do computador e prints (tutor de tela) | Só com sua autorização, ou prints que você anexar | Lidos por reconhecimento de texto local; a imagem fica em pasta temporária e é **apagada** em seguida |

A senha do perfil **nunca é gravada**.

## 2. Quem decide sobre os dados
Você. O app roda no seu computador e o tratamento é feito por você, para a sua declaração, sem finalidade econômica: nessa situação a LGPD não se aplica ao uso doméstico (art. 4º, I), e mesmo assim este projeto adota os princípios dela. Os mantenedores não são controladores nem operadores dos seus dados, porque não têm acesso a eles.

**Atenção:** se você usar o app para tratar dados de **outras pessoas** de forma profissional (por exemplo, como contador ou escritório), você passa a ser controlador ou operador desses dados e deve cumprir a LGPD por conta própria.

## 3. Consentimento e finalidade
A finalidade é uma só: ajudar você a organizar informações e documentos para o Imposto de Renda. O app pede:
- **Aceite dos Termos e desta Política** ao criar o perfil (registrado no perfil, com a versão do texto).
- **Consentimento específico e destacado** (LGPD, art. 11, I) antes de ler documentos, porque eles podem conter dados sensíveis de saúde.
- **Autorização do tutor de tela**, que você pode revogar quando quiser.
Você pode revogar qualquer consentimento apagando os dados ou usando "Redefinir tudo".

## 4. Com quem os dados são compartilhados
**Com ninguém, pelo projeto.** Existem apenas serviços que *você* escolhe usar:
- **Seu provedor de e-mail**, se ativar a recuperação por e-mail: ele recebe a mensagem com a chave de recuperação (nunca dados fiscais), segundo a política dele.
- **Sites gov.br**, quando você clica em um link do app: abrem no seu navegador, sob a política deles.
- **GitHub**, ao baixar o instalador: pode registrar seu endereço IP, segundo a política do GitHub.
- **IA e OCR (Ollama e Tesseract)**: rodam no seu computador; nada é enviado para a internet. **Não há provedor de IA externo** neste app.

## 5. Transferência internacional
O app não transfere dados para fora do seu computador. Se o seu provedor de e-mail armazenar mensagens em outro país, essa é uma decisão sua ao escolhê-lo.

## 6. Segurança
Cifragem AES-256-GCM em repouso; API local só em 127.0.0.1 com token por execução; documentos tratados como dados hostis; pastas só as autorizadas. Detalhes em [docs/security/SEGURANCA.md](docs/security/SEGURANCA.md).
Limites que você deve conhecer: **sem a senha e sem a chave de recuperação, ninguém consegue recuperar os dados** (nem o projeto). Quem tiver a chave de recuperação e o arquivo do perfil abre seus dados: proteja seu e-mail.

## 7. Por quanto tempo guardamos
Enquanto você mantiver o perfil neste computador. Você apaga quando quiser.

## 8. Seus direitos (LGPD, art. 18) e como exercê-los
| Direito | Como fazer no app |
|---|---|
| Confirmação e acesso | Telas de entrevista, documentos e pendências; "Exportar meus dados" |
| Correção | Responda de novo a pergunta; confirme ou refaça a leitura do documento |
| Eliminação | "Apagar os dados da minha declaração" ou "Redefinir tudo" (apaga também senha e chave) |
| Portabilidade | "Exportar meus dados" gera um arquivo JSON legível |
| Informação sobre compartilhamento | Seção 4 desta política |
| Revogar consentimento | "Parar de olhar" no tutor; apagar dados; "Redefinir tudo" |
Como os dados ficam só com você, não há pedido a fazer aos mantenedores: o exercício é imediato e feito por você.

## 9. Crianças e adolescentes
O app é destinado a adultos. Dados de dependentes menores são informados pelo responsável legal, para a declaração dele, e ficam apenas no perfil local.

## 10. Incidentes e vulnerabilidades
Não há servidor central que possa vazar dados. Se encontrar uma falha, use o relato privado do GitHub (aba *Security*), conforme [SECURITY.md](SECURITY.md). Nunca anexe documentos reais.

## 11. Mudanças
Mudanças relevantes são registradas no [CHANGELOG](CHANGELOG.md) e a versão deste texto muda. Ao abrir uma nova versão do app, o aceite pode ser pedido de novo.

## 12. Contato
Dúvidas sobre esta política: abra uma *issue* no repositório do projeto. Como os mantenedores não tratam dados pessoais seus, não há encarregado (DPO) a indicar.
