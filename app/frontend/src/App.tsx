import { useCallback, useEffect, useState } from 'react'
import { api, type Consentimentos, type InfoPerfil, type MensagemChat, type Pergunta, type Status } from './api'
import { Chat } from './Chat'
import { AceiteTermos, TextosLegais } from './Juridico'
import { Icone, Marca } from './Icones'
import { ConfigurarRecuperacao, Desbloqueio, Recuperar, RedefinirTudo } from './Telas'
import { Documentos, Auditoria, Orientacoes, Privacidade, Tutor } from './Telas'

const AVISO = 'Projeto independente e open source. Não possui vínculo institucional com a Receita Federal do Brasil.'
const MENU = [
  ['comecar', 'Começar minha declaração', 'Responda perguntas simples, uma de cada vez.', 'comecar', true],
  ['continuar', 'Continuar declaração', 'Retome de onde você parou.', 'continuar', true],
  ['duvidas', 'Tirar dúvidas com o assistente', 'Pergunte o que não entendeu e receba o que fazer em seguida.', 'duvidas', false],
  ['documentos', 'Organizar meus documentos', 'Leio só as pastas que você autorizar.', 'documentos', false],
  ['pendencias', 'Consultar pendências', 'Veja o que falta e o que precisa de atenção.', 'pendencias', false],
  ['orientacoes', 'Consultar orientações fiscais', 'Onde conseguir cada documento, com links oficiais.', 'orientacoes', false],
  ['config', 'Configurações e privacidade', 'Senha, recuperação e apagar dados.', 'config', false],
  ['tutor', 'Tutor de tela (programa da Receita)', 'Eu olho a tela e explico o próximo passo. Não clico em nada.', 'tutor', false],
] as const
type Tela = (typeof MENU)[number][0] | 'inicio' | 'recuperacao' | 'redefinir' | 'juridico'

export default function App() {
  const [tela, setTela] = useState<Tela>('inicio')
  const [status, setStatus] = useState<Status | null>(null)
  const [erro, setErro] = useState('')
  const [aberto, setAberto] = useState<boolean | null>(null)
  const [info, setInfo] = useState<InfoPerfil | null>(null)
  const [esqueci, setEsqueci] = useState(false)
  const [novo, setNovo] = useState(false)
  const [redefinindo, setRedefinindo] = useState(false)
  const [consent, setConsent] = useState<Consentimentos | null>(null)
  const [chatAberto, setChatAberto] = useState(false)
  const [conversa, setConversa] = useState<MensagemChat[]>([])
  const [pedido, setPedido] = useState<{ id: number; texto: string } | null>(null)
  const abrirChat = useCallback((texto?: string) => { if (texto) setPedido({ id: Date.now(), texto }); setChatAberto(true) }, [])
  const fecharChat = useCallback(() => setChatAberto(false), [])

  const atualizar = useCallback(() => {
    api.status().then(setStatus).catch(() => setErro('Não consegui atualizar o andamento. Tente novamente.'))
  }, [])
  useEffect(() => {
    // A API local pode levar alguns segundos para subir (executável empacotado): tenta por até ~90 s.
    let vivo = true
    const tentar = (n: number) => {
      api.perfil().then((p) => { if (vivo) { setErro(''); setInfo(p); setNovo(!p.existe); setAberto(p.desbloqueado) } }).catch(() => {
        if (!vivo) return
        if (n >= 90) setErro('Não consegui falar com o programa local. Feche e abra o IR Fácil AI de novo.')
        else { setErro('Iniciando o programa local…'); setTimeout(() => tentar(n + 1), 1000) }
      })
    }
    tentar(0)
    return () => { vivo = false }
  }, [])
  useEffect(() => { if (aberto) atualizar() }, [aberto, atualizar])
  useEffect(() => {
    if (aberto) api.consentimento().then(setConsent).catch(() => setErro('Não consegui verificar o aceite dos termos. Feche e abra o app de novo.'))
  }, [aberto])
  // só libera o app depois do aceite dos Termos e da Política (na versão atual dos textos)
  const liberado = !!aberto && !!consent?.termos

  const pct = status && status.total ? Math.round((status.respondidas / status.total) * 100) : 0

  const progresso = status && (
    <div aria-label="Progresso">
      <div className="mb-1 flex justify-between text-sm text-muted">
        <span>Exercício {status.exercicio}</span><span>{pct}% concluído</span>
      </div>
      <div className="bar"><div style={{ width: `${pct}%` }} /></div>
    </div>
  )

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-in">
          <Marca />
          <div>
            <h1>IR Fácil AI</h1>
            <span className="tag">Imposto de Renda 2027 · ano-calendário 2026</span>
          </div>
        </div>
      </header>
      <main className="shell">
        {(redefinindo || (aberto && tela === 'redefinir')) && (
          <RedefinirTudo onVoltar={() => { setRedefinindo(false); setTela('inicio') }}
            onFeito={() => {
              // volta ao estado de primeiro uso: sem perfil, sem andamento, tela de criar senha
              setRedefinindo(false); setEsqueci(false); setStatus(null); setErro(''); setTela('inicio')
              setInfo({ existe: false, desbloqueado: false, recuperacao: false, email_recuperacao: null })
              setNovo(true); setAberto(false)
            }} />
        )}
        {aberto === false && !esqueci && !redefinindo && (
          <Desbloqueio onEsqueci={info?.existe ? () => setEsqueci(true) : undefined} onRedefinir={info?.existe ? () => setRedefinindo(true) : undefined} recuperacao={info?.recuperacao} email={info?.email_recuperacao}
            onOk={() => { setErro(''); setAberto(true); if (novo) setTela('recuperacao') }} />
        )}
        {aberto === false && esqueci && !redefinindo && (
          <Recuperar email={info?.email_recuperacao} ativa={info?.recuperacao ?? false} onRedefinir={() => setRedefinindo(true)} onVoltar={() => setEsqueci(false)}
            onOk={() => { setErro(''); setEsqueci(false); setInfo({ ...info!, recuperacao: true }); setAberto(true) }} />
        )}
        {erro && <p role="alert" className="alert alert-warn">{erro}</p>}
        {aberto && consent && !consent.termos && <AceiteTermos onOk={() => api.consentimento().then(setConsent)} />}
        {liberado && tela === 'inicio' && info?.recuperacao === false && (
          <button onClick={() => setTela('recuperacao')} className="banner">
            <Icone nome="aviso" />
            <span>Se esquecer a senha, seus dados não podem ser recuperados. Ativar recuperação por e-mail</span>
          </button>
        )}
        {liberado && tela === 'recuperacao' && (
          <ConfigurarRecuperacao onPular={() => setTela('inicio')}
            onFim={() => { setInfo({ ...info!, recuperacao: true }); setNovo(false); setTela('inicio') }} />
        )}
        {liberado && tela === 'inicio' && status && (
          <section className="card hero" aria-label="Seu andamento">
            <div className="anel" aria-hidden="true">
              <svg width="92" height="92" viewBox="0 0 92 92">
                <circle cx="46" cy="46" r="39" fill="none" stroke="var(--rebaixo)" strokeWidth="10" />
                {pct > 0 && <circle cx="46" cy="46" r="39" fill="none" stroke="var(--marca)" strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={`${(pct / 100) * 245.04} 245.04`} />}
              </svg>
              <b>{pct}%</b>
            </div>
            <div style={{ flex: 1 }}>
              <h2>Sua declaração de {status.exercicio}</h2>
              <p className="text-muted" style={{ margin: 0 }}>{status.respondidas} de {status.total} perguntas respondidas</p>
              <p style={{ margin: '6px 0 0' }}><span>{pct}% concluído</span></p>
            </div>
          </section>
        )}
        {liberado && tela !== 'inicio' && tela !== 'recuperacao' && tela !== 'redefinir' && progresso}
        {liberado && tela === 'inicio' && (
          <nav className="tiles" aria-label="O que você quer fazer?">
            {MENU.map(([id, rotulo, desc, icone, destaque]) => (
              <button key={id} onClick={() => (id === 'duvidas' ? abrirChat() : setTela(id))} aria-label={rotulo} aria-describedby={`d-${id}`}
                className={`tile ${destaque ? 'tile-main' : ''} ${id === 'tutor' || id === 'duvidas' ? 'tile-wide' : ''} ${id === 'duvidas' ? 'tile-ouro' : ''}`}>
                <span className="ico"><Icone nome={icone} /></span>
                <span><strong>{rotulo}</strong><small id={`d-${id}`}>{desc}</small></span>
              </button>
            ))}
          </nav>
        )}
        {liberado && (tela === 'comecar' || tela === 'continuar') && <Entrevista onMudou={atualizar} onSair={() => setTela('inicio')} onDuvida={abrirChat} />}
        {liberado && tela === 'config' && <Privacidade onSair={() => setTela('inicio')} onRecuperacao={() => setTela('recuperacao')} onRedefinir={() => setTela('redefinir')} onJuridico={() => setTela('juridico')} />}
        {liberado && tela === 'juridico' && <TextosLegais onSair={() => setTela('config')} />}
        {liberado && tela === 'documentos' && <Documentos onMudou={atualizar} onSair={() => setTela('inicio')} />}
        {liberado && tela === 'pendencias' && <Auditoria onSair={() => setTela('inicio')} />}
        {liberado && tela === 'orientacoes' && <Orientacoes onSair={() => setTela('inicio')} />}
        {liberado && tela === 'tutor' && <Tutor onSair={() => setTela('inicio')} />}
      </main>
      {liberado && !chatAberto && (
        <button className="chat-fab" onClick={() => abrirChat()} aria-label="Dúvidas? Pergunte ao assistente">
          <Icone nome="duvidas" /> <span>Dúvidas?</span>
        </button>
      )}
      {liberado && chatAberto && <Chat msgs={conversa} setMsgs={setConversa} pedido={pedido} onFechar={fecharChat} />}
      <footer className="foot">{AVISO}</footer>
    </div>
  )
}

function Painel(p: { titulo: string; children: React.ReactNode; onSair: () => void }) {
  return (
    <section className="card">
      <h2 className="h2 mb-3">{p.titulo}</h2>
      <p className="mb-4">{p.children}</p>
      <button onClick={p.onSair} className="btn btn-quiet">Voltar</button>
    </section>
  )
}

function Entrevista({ onMudou, onSair, onDuvida }: { onMudou: () => void; onSair: () => void; onDuvida: (texto: string) => void }) {
  const [p, setP] = useState<Pergunta | null>(null)
  const [num, setNum] = useState('')
  const carregar = () => api.proxima().then(setP)
  useEffect(() => { void carregar() }, [])
  const enviar = async (id: string, v: boolean | number) => {
    await api.responder(id, v); setNum(''); onMudou(); await carregar()
  }
  if (!p) return <p>Carregando…</p>
  if (p.fim) return <Painel titulo="Fim das perguntas" onSair={onSair}>Você respondeu tudo por agora. Próximo passo: organizar seus documentos.</Painel>
  return (
    <section className="card">
      <h2 className="h2 mb-2">{p.texto}</h2>
      <p className="mb-1 text-muted"><b>Por que perguntamos:</b> {p.porque}</p>
      {p.documento && <p className="mb-4 text-muted"><b>Documento necessário:</b> {p.documento}</p>}
      {p.tipo === 'sim_nao' ? (
        <div className="flex gap-3">
          <button onClick={() => enviar(p.id, true)} className="btn btn-primary btn-big flex-1">Sim</button>
          <button onClick={() => enviar(p.id, false)} className="btn btn-quiet btn-big flex-1">Não</button>
        </div>
      ) : (
        <div className="flex gap-3">
          <input aria-label="Resposta" inputMode="decimal" value={num} onChange={(e) => setNum(e.target.value)} className="input flex-1" />
          <button disabled={num === '' || isNaN(Number(num)) || Number(num) < 0} onClick={() => enviar(p.id, Number(num))} className="btn btn-primary">Confirmar</button>
        </div>
      )}
      <p className="mt-4"><button onClick={() => onDuvida(`Explique com palavras simples: ${p.texto} Por que isso importa e onde acho o documento?`)} className="btn btn-quiet btn-sm">Não entendi esta pergunta</button></p>
      <button onClick={onSair} className="link mt-5">Salvar e voltar ao início</button>
    </section>
  )
}
