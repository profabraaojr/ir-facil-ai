// Entrevista condicional. Porta de agents/interviewer/flow.py: mesma ordem, mesmas regras.
export type Tipo = 'sim_nao' | 'numero' | 'texto'
export type Respostas = Record<string, boolean | number | string>

export type Pergunta = {
  id: string
  texto: string
  porque: string
  documento: string | null
  tipo: Tipo
  se: (r: Respostas) => boolean
}

const sim = (chave: string) => (r: Respostas) => r[chave] === true

export const PERGUNTAS: Pergunta[] = [
  { id: 'trabalho_clt', texto: 'Você trabalhou com carteira assinada em 2026?', porque: 'Salários de empresa entram na declaração.', documento: 'Informe de rendimentos da empresa', tipo: 'sim_nao', se: () => true },
  { id: 'trabalho_clt_n_empresas', texto: 'Em quantas empresas você trabalhou?', porque: 'Cada empresa fornece um informe próprio.', documento: 'Um informe por empresa', tipo: 'numero', se: sim('trabalho_clt') },
  { id: 'autonomo', texto: 'Você prestou serviços por conta própria (autônomo/MEI/freelancer)?', porque: 'Esses ganhos têm regras e documentos diferentes.', documento: 'Recibos ou notas emitidas', tipo: 'sim_nao', se: () => true },
  { id: 'aposentadoria', texto: 'Você recebeu aposentadoria ou pensão?', porque: 'O INSS ou outro órgão emite um informe específico.', documento: 'Informe de rendimentos do INSS', tipo: 'sim_nao', se: () => true },
  { id: 'aluguel_recebido', texto: 'Você tem imóvel alugado para outra pessoa?', porque: 'Aluguel recebido é rendimento.', documento: 'Contrato e comprovantes de aluguel', tipo: 'sim_nao', se: () => true },
  { id: 'aluguel_valor_mensal', texto: 'Quanto você recebeu de aluguel por mês, em média (R$)?', porque: 'Para conferir com os comprovantes.', documento: 'Recibos de aluguel', tipo: 'numero', se: sim('aluguel_recebido') },
  { id: 'investimentos', texto: 'Você tem investimentos (poupança, CDB, ações, fundos)?', porque: 'Bancos e corretoras enviam informes de rendimentos e posição.', documento: 'Informe do banco/corretora', tipo: 'sim_nao', se: () => true },
  { id: 'dependentes', texto: 'Você tem dependentes (filhos, cônjuge, pais)?', porque: 'Dependentes podem afetar deduções e exigem CPF.', documento: 'Documentos dos dependentes', tipo: 'sim_nao', se: () => true },
  { id: 'despesas_medicas', texto: 'Você teve gastos com saúde (consultas, exames, plano)?', porque: 'Podem ser informados na declaração.', documento: 'Recibos e informe do plano de saúde', tipo: 'sim_nao', se: () => true },
  { id: 'despesas_educacao', texto: 'Você pagou escola, faculdade ou curso para você ou dependentes?', porque: 'Gastos de instrução entram na declaração.', documento: 'Boletos e informe da instituição', tipo: 'sim_nao', se: () => true },
  { id: 'previdencia', texto: 'Você contribui para previdência privada (PGBL/VGBL)?', porque: 'Gera informe com valores pagos.', documento: 'Informe da previdência', tipo: 'sim_nao', se: () => true },
  { id: 'imovel_veiculo', texto: 'Você tem imóveis ou veículos em seu nome?', porque: 'Bens precisam ser informados.', documento: 'Escritura/matrícula, documento do veículo', tipo: 'sim_nao', se: () => true },
  { id: 'venda_bens', texto: 'Você vendeu ou comprou imóvel ou veículo em 2026?', porque: 'Vendas podem gerar imposto sobre ganho.', documento: 'Contrato de compra/venda', tipo: 'sim_nao', se: () => true },
  { id: 'exterior', texto: 'Você recebeu dinheiro ou tem bens fora do Brasil?', porque: 'Há regras específicas para o exterior.', documento: 'Extratos do exterior', tipo: 'sim_nao', se: () => true },
  { id: 'atividade_rural', texto: 'Você teve atividade rural?', porque: 'Atividade rural tem apuração própria.', documento: 'Livro caixa e notas', tipo: 'sim_nao', se: () => true },
]

const POR_ID = new Map(PERGUNTAS.map((p) => [p.id, p]))

export function proxima(r: Respostas): Pergunta | null {
  return PERGUNTAS.find((p) => !(p.id in r) && p.se(r)) ?? null
}

export function progresso(r: Respostas): { respondidas: number; total: number } {
  const aplicaveis = PERGUNTAS.filter((p) => p.se(r))
  return { respondidas: aplicaveis.filter((p) => p.id in r).length, total: aplicaveis.length }
}

/** Documentos a reunir: só para perguntas respondidas "sim" (ou com valor) que pedem documento. */
export function documentosAReunir(r: Respostas): string[] {
  const docs: string[] = []
  for (const p of PERGUNTAS) {
    if (!(p.id in r) || !p.documento) continue
    const v = r[p.id]
    if (v === true || (typeof v === 'number' && v > 0)) docs.push(p.documento)
  }
  return docs
}

export function validar(id: string, valor: unknown): boolean | number | string {
  const p = POR_ID.get(id)
  if (!p) throw new Error('pergunta desconhecida')
  if (p.tipo === 'sim_nao' && typeof valor === 'boolean') return valor
  if (p.tipo === 'numero' && typeof valor === 'number' && Number.isFinite(valor) && valor >= 0) return valor
  if (p.tipo === 'texto' && typeof valor === 'string') return valor
  throw new Error(`resposta inválida para ${id}`)
}
