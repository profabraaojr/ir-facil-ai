import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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

test('perfil com recuperação mostra "Esqueci minha senha" e fluxo de nova chave', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'perfil').mockResolvedValueOnce({ existe: true, desbloqueado: false, recuperacao: true, email_recuperacao: 'm***@exemplo.test' })
  const rec = vi.fn().mockResolvedValue({ ok: true, chave: 'NOVA-CHAVE', enviado: true, erro: null })
  ;(api as unknown as Record<string, unknown>).recuperar = rec
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Esqueci minha senha/ }))
  fireEvent.change(screen.getByLabelText('Chave de recuperação'), { target: { value: 'AAAA-BBBB' } })
  fireEvent.change(screen.getByLabelText(/Nova senha/), { target: { value: 'senha-nova-12' } })
  fireEvent.click(screen.getByRole('button', { name: 'Recuperar' }))
  expect(await screen.findByText('NOVA-CHAVE')).toBeInTheDocument()
  expect(rec).toHaveBeenCalledWith('AAAA-BBBB', 'senha-nova-12')
})

test('perfil sem recuperação oferece ativar por e-mail', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'perfil').mockResolvedValueOnce({ existe: true, desbloqueado: true, recuperacao: false })
  const cfg = vi.fn().mockResolvedValue({ chave: 'CHAVE-GERADA', enviado: false, erro: null, smtp_configurado: false, email: 'm***@x.co' })
  ;(api as unknown as Record<string, unknown>).configurarRecuperacao = cfg
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Ativar recuperação por e-mail/ }))
  fireEvent.change(screen.getByLabelText('Seu e-mail'), { target: { value: 'maria@x.co' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gerar e enviar a chave' }))
  expect(await screen.findByText('CHAVE-GERADA')).toBeInTheDocument()
  expect(cfg).toHaveBeenCalledWith('maria@x.co', undefined)
})

test('redefinir tudo exige digitar APAGAR e volta à criação de senha', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'perfil').mockResolvedValueOnce({ existe: true, desbloqueado: false, recuperacao: false })
  const red = vi.fn().mockResolvedValue({ ok: true })
  ;(api as unknown as Record<string, unknown>).redefinir = red
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Redefinir tudo e começar do zero/ }))
  const apagar = screen.getByRole('button', { name: 'Apagar tudo' })
  expect(apagar).toBeDisabled()
  fireEvent.change(screen.getByLabelText(/digite APAGAR/), { target: { value: 'apagar' } })
  fireEvent.click(apagar)
  expect(await screen.findByLabelText('Senha')).toBeInTheDocument()
  expect(red).toHaveBeenCalledWith('apagar')
})

test('"Esqueci minha senha" aparece sempre; sem recuperação ativa explica e oferece começar do zero', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'perfil').mockResolvedValueOnce({ existe: true, desbloqueado: false, recuperacao: false })
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Esqueci minha senha/ }))
  expect(screen.getByText(/não tem recuperação por e-mail ativada/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Apagar tudo e começar do zero' }))
  expect(await screen.findByLabelText(/digite APAGAR/)).toBeInTheDocument()
})
