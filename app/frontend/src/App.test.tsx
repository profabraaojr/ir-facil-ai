import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'

vi.mock('./api', () => ({
  api: {
    perfil: () => Promise.resolve({ existe: true, desbloqueado: true }),
    consentimento: () => Promise.resolve({ termos: true, dados_sensiveis: true, versao: 'x' }),
    juridico: () => Promise.resolve({ versao: 'x', privacidade: '# Política de Privacidade\n\n- item um\n\n| A | B |\n|---|---|\n| 1 | **2** |', termos: '# Termos de Uso\n\nTexto.' }),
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

test('tutor: anexar print mostra a orientação sem precisar autorizar a leitura da tela', async () => {
  const { api } = await import('./api')
  const orient = vi.fn().mockResolvedValue({ ficha: 'Dependentes', mensagem: 'Você está na ficha «Dependentes».', proximo_passo: 'Confira os CPFs.',
    erros_na_tela: [], bloqueada: false, fonte: 'print', destaque: null })
  ;(api as unknown as Record<string, unknown>).tutorOrientarImagem = orient
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Tutor de tela/ }))
  const arq = new File([new Uint8Array([137, 80, 78, 71])], 'print.png', { type: 'image/png' })
  fireEvent.change(screen.getByLabelText('Escolher print', { selector: 'input' }), { target: { files: [arq] } })
  fireEvent.click(await screen.findByRole('button', { name: 'Analisar este print' }))
  expect(await screen.findByText(/Você está na ficha «Dependentes»/)).toBeInTheDocument()
  expect(screen.getByText(/print anexado/)).toBeInTheDocument()
  expect(orient.mock.calls[0][0]).toMatch(/^data:image\/png;base64,/)
})

test('chatbot: botão flutuante abre, responde, mostra sugestões e links', async () => {
  const { api } = await import('./api')
  const chat = vi.fn().mockResolvedValue({ resposta: 'Malha fina é quando a declaração fica retida.\n\nFonte oficial: https://www.gov.br/pt-br/servicos/entregar-documentos-de-malha-fiscal-de-imposto-de-renda',
    fontes: [], usou_ia: false, sugestoes: ['Como corrijo minha declaração?'] })
  ;(api as unknown as Record<string, unknown>).chat = chat
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Dúvidas? Pergunte ao assistente' }))
  expect(screen.getByRole('dialog', { name: 'Assistente de dúvidas' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Sua dúvida'), { target: { value: 'o que é malha fina?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
  expect(await screen.findByText(/Malha fina é quando/)).toBeInTheDocument()
  expect(chat.mock.calls[0][0]).toEqual([{ papel: 'usuario', texto: 'o que é malha fina?' }])
  expect(screen.getByRole('link', { name: /gov\.br\/pt-br\/servicos/ })).toHaveAttribute('href', expect.stringContaining('https://www.gov.br'))
  fireEvent.click(await screen.findByRole('button', { name: 'Como corrijo minha declaração?' }))
  await vi.waitFor(() => expect(chat).toHaveBeenCalledTimes(2))
  expect(chat.mock.calls[1][0]).toHaveLength(3)  // histórico vai junto
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('chatbot: "Não entendi esta pergunta" abre o chat já perguntando', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'proxima').mockResolvedValue({ fim: false, id: 'x', texto: 'Você tem dependentes?', porque: 'p', documento: null, tipo: 'sim_nao' })
  const chat = vi.fn().mockResolvedValue({ resposta: 'Dependente é quem você sustenta.', fontes: [], usou_ia: false, sugestoes: [] })
  ;(api as unknown as Record<string, unknown>).chat = chat
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Começar minha declaração' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Não entendi esta pergunta' }))
  expect(await screen.findByText('Dependente é quem você sustenta.')).toBeInTheDocument()
  expect(chat.mock.calls[0][0][0].texto).toContain('Você tem dependentes?')
})

test('aceite dos termos bloqueia o app até marcar e aceitar', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'consentimento').mockResolvedValueOnce({ termos: false, dados_sensiveis: false, versao: 'x' })
    .mockResolvedValue({ termos: true, dados_sensiveis: false, versao: 'x' })
  const consentir = vi.fn().mockResolvedValue({ termos: true, dados_sensiveis: false, versao: 'x' })
  ;(api as unknown as Record<string, unknown>).consentir = consentir
  render(<App />)
  expect(await screen.findByText('Antes de começar')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Começar minha declaração' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Dúvidas? Pergunte ao assistente' })).not.toBeInTheDocument()
  const botao = screen.getByRole('button', { name: 'Aceitar e continuar' })
  expect(botao).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(botao)
  expect(await screen.findByRole('button', { name: 'Começar minha declaração' })).toBeInTheDocument()
  expect(consentir).toHaveBeenCalledWith('termos')
})

test('documentos pedem consentimento específico para dados sensíveis antes de ler', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'consentimento').mockResolvedValue({ termos: true, dados_sensiveis: false, versao: 'x' })
  const consentir = vi.fn().mockResolvedValue({ termos: true, dados_sensiveis: true, versao: 'x' })
  Object.assign(api, { consentir, pastas: () => Promise.resolve({ pastas: [] }), arquivos: () => Promise.resolve({ arquivos: [] }), documentos: () => Promise.resolve([]) })
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Organizar meus documentos' }))
  expect(await screen.findByText(/dados sensíveis/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: 'Dar consentimento' }))
  await vi.waitFor(() => expect(consentir).toHaveBeenCalledWith('dados_sensiveis'))
  await vi.waitFor(() => expect(screen.queryByText('Seu consentimento para ler documentos')).not.toBeInTheDocument())
})

test('configurações: ler os textos legais e exportar os dados', async () => {
  const { api } = await import('./api')
  vi.spyOn(api, 'consentimento').mockResolvedValue({ termos: true, dados_sensiveis: true, versao: 'x' })
  const exportar = vi.fn().mockResolvedValue({ respostas: {} })
  ;(api as unknown as Record<string, unknown>).exportar = exportar
  URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn()
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Configurações e privacidade' }))
  fireEvent.click(screen.getByRole('button', { name: 'Exportar meus dados (JSON)' }))
  expect(await screen.findByText(/irfacil-meus-dados\.json/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Termos e Política de Privacidade' }))
  expect(await screen.findByRole('heading', { name: 'Termos de Uso' })).toBeInTheDocument()
  fireEvent.click(screen.getByText('Política de Privacidade', { selector: 'summary' }))
  expect(await screen.findByRole('cell', { name: '2' })).toBeInTheDocument() // tabela renderizada
})
