import { describe, expect, it } from 'vitest'
import { abrirPerfil, criarPerfil, exportarBackup, importarBackup, ITERACOES, SenhaIncorreta, salvarEstado } from './crypto'

const SENHA = 'senha-de-teste-123'
const estado = { respostas: { trabalho_clt: true }, termosAceitos: '2027-01-01' }

describe('perfil cifrado', () => {
  it('abre com a senha certa e recupera o estado', async () => {
    const { perfil } = await criarPerfil(SENHA, estado)
    const { estado: lido } = await abrirPerfil(perfil, SENHA)
    expect(lido).toEqual(estado)
  })

  it('recusa senha errada', async () => {
    const { perfil } = await criarPerfil(SENHA, estado)
    await expect(abrirPerfil(perfil, 'outra-senha-456')).rejects.toBeInstanceOf(SenhaIncorreta)
  })

  it('nunca grava a senha em texto claro', async () => {
    const { perfil } = await criarPerfil(SENHA, estado)
    expect(JSON.stringify(perfil)).not.toContain(SENHA)
    expect(perfil.iteracoes).toBe(ITERACOES)
  })

  it('regrava o estado com a mesma chave e reabre', async () => {
    const { perfil, dek } = await criarPerfil(SENHA, estado)
    const novo = { ...estado, respostas: { trabalho_clt: true, autonomo: false } }
    const regravado = await salvarEstado(perfil, dek, novo)
    const { estado: lido } = await abrirPerfil(regravado, SENHA)
    expect(lido).toEqual(novo)
  })
})

describe('backup cifrado', () => {
  it('importa com a senha do backup', async () => {
    const texto = await exportarBackup(estado, 'backup-senha-789')
    expect(texto).not.toContain('trabalho_clt')
    expect(await importarBackup(texto, 'backup-senha-789')).toEqual(estado)
  })

  it('recusa a senha errada do backup', async () => {
    const texto = await exportarBackup(estado, 'backup-senha-789')
    await expect(importarBackup(texto, 'errada-errada-1')).rejects.toBeInstanceOf(SenhaIncorreta)
  })

  it('recusa arquivo que não é backup do app', async () => {
    await expect(importarBackup('{"x":1}', 'qualquer-senha-1')).rejects.toThrow('arquivo inválido')
  })
})
