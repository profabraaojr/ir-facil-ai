/** Dentro do app (Tauri) `target="_blank"` não abre nada: aqui os links https de sites oficiais
 * (gov.br) vão para o navegador do Windows e qualquer outro endereço é bloqueado, para a janela
 * do app nunca navegar para fora. No navegador comum o comportamento normal é mantido. */
export const hostOficial = (h: string) => h === 'gov.br' || h.endsWith('.gov.br')

export function instalarAberturaDeLinks(): void {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || !('__TAURI_INTERNALS__' in window)) return
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a) return
    let url: URL
    try { url = new URL(a.href) } catch { return }
    if (url.origin === window.location.origin) return // navegação interna
    e.preventDefault()
    if (url.protocol === 'https:' && hostOficial(url.hostname)) {
      void import('@tauri-apps/plugin-opener').then((m) => m.openUrl(url.href))
    }
  })
}
