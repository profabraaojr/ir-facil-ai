import { afterEach, beforeAll, expect, test, vi } from 'vitest'

const openUrl = vi.fn()
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: (u: string) => openUrl(u) }))

beforeAll(async () => { (await import('./links')).instalarAberturaDeLinks() })
afterEach(() => { openUrl.mockClear(); delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__; document.body.innerHTML = '' })

function clicar(href: string) {
  document.body.innerHTML = `<a href="${href}" target="_blank">x</a>`
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
  document.querySelector('a')!.dispatchEvent(ev)
  return ev
}

test('no app, link gov.br abre no navegador do Windows', async () => {
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
  const ev = clicar('https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda')
  expect(ev.defaultPrevented).toBe(true)
  await vi.waitFor(() => expect(openUrl).toHaveBeenCalledWith('https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda'))
})

test('no app, link fora do gov.br ou sem https é bloqueado (nunca abre nem navega)', async () => {
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
  for (const h of ['https://golpe.example/x', 'http://www.gov.br/x', 'https://gov.br.golpe.example/x', 'https://meugov.br/x']) {
    expect(clicar(h).defaultPrevented).toBe(true)
  }
  await new Promise((r) => setTimeout(r, 30))
  expect(openUrl).not.toHaveBeenCalled()
})

test('no app, meu.inss.gov.br é permitido', async () => {
  (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {}
  clicar('https://meu.inss.gov.br/')
  await vi.waitFor(() => expect(openUrl).toHaveBeenCalledWith('https://meu.inss.gov.br/'))
})

test('no navegador comum o comportamento normal é mantido', () => {
  expect(clicar('https://www.gov.br/x').defaultPrevented).toBe(false)
  expect(openUrl).not.toHaveBeenCalled()
})
