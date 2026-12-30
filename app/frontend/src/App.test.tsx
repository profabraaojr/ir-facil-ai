import { expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

vi.mock('./api', () => ({
  api: {
    status: () => Promise.resolve({ aviso: '', exercicio: 2027, respondidas: 1, total: 4, regras_pendentes: 7 }),
    proxima: () => Promise.resolve({ fim: true }),
    responder: () => Promise.resolve({}),
  },
}))

test('mostra aviso de independência e os 6 caminhos', async () => {
  render(<App />)
  expect(screen.getByText(/Não possui vínculo institucional/)).toBeInTheDocument()
  for (const t of ['Começar minha declaração', 'Continuar declaração', 'Organizar meus documentos',
    'Consultar pendências', 'Consultar orientações fiscais', 'Configurações e privacidade'])
    expect(screen.getByRole('button', { name: t })).toBeInTheDocument()
  expect(await screen.findByText('25% concluído')).toBeInTheDocument()
})
