import { describe, expect, it } from 'vitest'
import { documentosAReunir, PERGUNTAS, progresso, proxima, validar } from './interview'

describe('entrevista', () => {
  it('começa pelo trabalho com carteira e tem 15 perguntas, como no desktop', () => {
    expect(proxima({})?.id).toBe('trabalho_clt')
    expect(PERGUNTAS).toHaveLength(15)
  })

  it('pergunta quantas empresas só depois de "sim" em carteira', () => {
    expect(proxima({ trabalho_clt: false })?.id).toBe('autonomo')
    expect(proxima({ trabalho_clt: true })?.id).toBe('trabalho_clt_n_empresas')
  })

  it('soma só as perguntas aplicáveis no progresso', () => {
    expect(progresso({ trabalho_clt: false })).toEqual({ respondidas: 1, total: 13 })
  })

  it('lista documentos só de respostas afirmativas', () => {
    const docs = documentosAReunir({ trabalho_clt: true, dependentes: false, despesas_medicas: true })
    expect(docs).toContain('Informe de rendimentos da empresa')
    expect(docs).toContain('Recibos e informe do plano de saúde')
    expect(docs).not.toContain('Documentos dos dependentes')
  })

  it('rejeita tipo errado de resposta', () => {
    expect(() => validar('trabalho_clt', 'sim')).toThrow()
    expect(() => validar('trabalho_clt_n_empresas', -1)).toThrow()
    expect(validar('trabalho_clt', true)).toBe(true)
  })
})
