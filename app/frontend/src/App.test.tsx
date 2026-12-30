import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

vi.mock('./api', () => ({
  api: {
    perfil: () => Promise.resolve({ existe: true, desbloqueado: true }),
    status: () => Promise.resolve({ aviso: '', exercicio: 2027, respondidas: 1, total: 4, regras_pendentes: 7 }),
    proxima: () => Promise.resolve({ fim: true }),
    responder: () => Promise.resolve({}),
  },
}))

test('mostra aviso de independência e os 6 caminhos', async () => {
  render(<App />)
  expect(screen.getByText(/Não possui vínculo institucional/)).toBeInTheDocument()
  await screen.findByRole('button', { name: 'Começar minha declaração' })
  for (const t of ['Tutor de tela (programa da Receita)', 'Começar minha declaração', 'Continuar declaração', 'Organizar meus documentos',
    'Consultar pendências', 'Consultar orientações fiscais', 'Configurações e privacidade'])
    expect(screen.getByRole('button', { name: t })).toBeInTheDocument()
  expect(await screen.findByText('25% concluído')).toBeInTheDocument()
})

test('perfil bloqueado mostra tela de senha', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'perfil').mockResolvedValueOnce({ existe: true, desbloqueado: false })
  render(<App />)
  expect(await screen.findByLabelText('Senha')).toBeInTheDocument()
})

test('tenta de novo enquanto a API local sobe', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'perfil').mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ existe: true, desbloqueado: true })
  render(<App />)
  expect(await screen.findByText('Iniciando o programa local…')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Começar minha declaração' }, { timeout: 4000 })).toBeInTheDocument()
})
