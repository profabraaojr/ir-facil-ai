import { useEffect, useRef, useState } from 'react'
import { api, type MensagemChat } from './api'
import { Icone } from './Icones'

const SUGESTOES_INICIAIS = ['O que eu faço agora?', 'Onde consigo meu informe de rendimentos?', 'O que é malha fina?', 'Quais documentos preciso guardar?']
const URL = /(https?:\/\/[^\s)>\]]+)/g

/** Troca endereços por links clicáveis; o backend já removeu qualquer link fora da lista oficial. */
function comLinks(t: string) {
  return t.split(URL).map((p, i) => (i % 2 ? <a key={i} href={p} target="_blank" rel="noreferrer" className="link">{p.replace(/[.,;]+$/, '')}</a> : p))
}

export function Chat({ msgs, setMsgs, pedido, onFechar }: {
  msgs: MensagemChat[]; setMsgs: (m: MensagemChat[]) => void; pedido: { id: number; texto: string } | null; onFechar: () => void
}) {
  const [txt, setTxt] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [sug, setSug] = useState<string[]>(SUGESTOES_INICIAIS)
  const fim = useRef<HTMLDivElement>(null)
  const feito = useRef<number | null>(null)

  const enviar = async (t: string) => {
    const texto = t.trim()
    if (!texto || ocupado) return
    const novas: MensagemChat[] = [...msgs, { papel: 'usuario', texto }]
    setMsgs(novas); setTxt(''); setOcupado(true)
    try {
      const r = await api.chat(novas.slice(-12))
      setMsgs([...novas, { papel: 'assistente', texto: r.resposta }]); setSug(r.sugestoes ?? [])
    } catch {
      setMsgs([...novas, { papel: 'assistente', texto: 'Não consegui responder agora. Tente de novo em instantes.' }])
    } finally { setOcupado(false) }
  }

  // pergunta que veio de outro lugar do app (ex.: "Não entendi esta pergunta")
  useEffect(() => {
    if (pedido && feito.current !== pedido.id) { feito.current = pedido.id; void enviar(pedido.texto) }
  }, [pedido]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fim.current?.scrollIntoView?.({ block: 'end' }) }, [msgs, ocupado])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onFechar])

  return (
    <aside className="chat" role="dialog" aria-label="Assistente de dúvidas">
      <header className="chat-top">
        <span className="chat-ico"><Icone nome="duvidas" /></span>
        <div style={{ flex: 1 }}>
          <strong>Assistente de dúvidas</strong>
          <small>Explico em palavras simples</small>
        </div>
        {msgs.length > 0 && <button className="chat-btn" onClick={() => { setMsgs([]); setSug(SUGESTOES_INICIAIS) }}>Limpar</button>}
        <button className="chat-btn" onClick={onFechar} aria-label="Fechar assistente">✕</button>
      </header>
      <div className="chat-msgs" aria-live="polite">
        <div className="msg msg-a">Oi! Tire suas dúvidas sobre o Imposto de Renda ou sobre o que fazer agora no app. Não digite senhas nem CPF.</div>
        {msgs.map((m, i) => <div key={i} className={`msg ${m.papel === 'usuario' ? 'msg-u' : 'msg-a'}`}>{comLinks(m.texto)}</div>)}
        {ocupado && <div className="msg msg-a" role="status">Pensando…</div>}
        <div ref={fim} />
      </div>
      {!ocupado && sug.length > 0 && (
        <div className="chat-sug">{sug.map((s) => <button key={s} className="chip" onClick={() => void enviar(s)}>{s}</button>)}</div>
      )}
      <form className="chat-form" onSubmit={(e) => { e.preventDefault(); void enviar(txt) }}>
        <label htmlFor="chat-texto" className="sr-only">Sua dúvida</label>
        <textarea id="chat-texto" rows={1} value={txt} placeholder="Escreva sua dúvida…" onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(txt) } }} maxLength={600} />
        <button className="btn btn-primary btn-sm" disabled={!txt.trim() || ocupado} type="submit">Enviar</button>
      </form>
      <p className="chat-nota">Ajuda de apoio: não substitui a Receita nem um contador.</p>
    </aside>
  )
}
