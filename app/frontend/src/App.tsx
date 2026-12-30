import { useCallback, useEffect, useState } from 'react'
import { api, type Pergunta, type Status } from './api'
import { Desbloqueio } from './Telas'
import { Documentos, Auditoria, Orientacoes, Privacidade, Tutor } from './Telas'

const AVISO = 'Projeto independente e open source. Não possui vínculo institucional com a Receita Federal do Brasil.'
const MENU = [
  ['comecar', 'Começar minha declaração'],
  ['continuar', 'Continuar declaração'],
  ['documentos', 'Organizar meus documentos'],
  ['pendencias', 'Consultar pendências'],
  ['orientacoes', 'Consultar orientações fiscais'],
  ['config', 'Configurações e privacidade'],
  ['tutor', 'Tutor de tela (programa da Receita)'],
] as const
type Tela = (typeof MENU)[number][0] | 'inicio'

export default function App() {
  const [tela, setTela] = useState<Tela>('inicio')
  const [status, setStatus] = useState<Status | null>(null)
  const [erro, setErro] = useState('')
  const [aberto, setAberto] = useState<boolean | null>(null)

  const atualizar = useCallback(() => {
    api.status().then(setStatus).catch(() => setErro('Não consegui atualizar o andamento. Tente novamente.'))
  }, [])
  useEffect(() => {
    // A API local pode levar alguns segundos para subir (executável empacotado): tenta por até ~90 s.
    let vivo = true
    const tentar = (n: number) => {
      api.perfil().then((p) => { if (vivo) { setErro(''); setAberto(p.desbloqueado) } }).catch(() => {
        if (!vivo) return
        if (n >= 90) setErro('Não consegui falar com o programa local. Feche e abra o IR Fácil AI de novo.')
        else { setErro('Iniciando o programa local…'); setTimeout(() => tentar(n + 1), 1000) }
      })
    }
    tentar(0)
    return () => { vivo = false }
  }, [])
  useEffect(() => { if (aberto) atualizar() }, [aberto, atualizar])

  const pct = status && status.total ? Math.round((status.respondidas / status.total) * 100) : 0

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-teal-800 px-6 py-4 text-white">
        <h1 className="text-2xl font-bold">IR Fácil AI</h1>
        <p className="text-sm text-teal-100">{AVISO}</p>
      </header>
      <main className="mx-auto max-w-2xl p-6">
        {aberto === false && <Desbloqueio onOk={() => { setErro(''); setAberto(true) }} />}
        {erro && <p role="alert" className="mb-4 rounded bg-amber-100 p-3">{erro}</p>}
        {status && (
          <div className="mb-6" aria-label="Progresso">
            <div className="mb-1 flex justify-between text-sm">
              <span>Exercício {status.exercicio}</span><span>{pct}% concluído</span>
            </div>
            <div className="h-3 rounded bg-slate-200"><div className="h-3 rounded bg-teal-600" style={{ width: `${pct}%` }} /></div>
          </div>
        )}
        {aberto && tela === 'inicio' && (
          <nav className="grid gap-3">
            {MENU.map(([id, rotulo]) => (
              <button key={id} onClick={() => setTela(id)}
                className="rounded-xl bg-white p-5 text-left text-xl font-semibold shadow hover:bg-teal-50 focus:outline-4 focus:outline-teal-600">
                {rotulo}
              </button>
            ))}
          </nav>
        )}
        {(tela === 'comecar' || tela === 'continuar') && <Entrevista onMudou={atualizar} onSair={() => setTela('inicio')} />}
        {aberto && tela === 'config' && <Privacidade onSair={() => setTela('inicio')} />}
        {aberto && tela === 'documentos' && <Documentos onMudou={atualizar} onSair={() => setTela('inicio')} />}
        {aberto && tela === 'pendencias' && <Auditoria onSair={() => setTela('inicio')} />}
        {aberto && tela === 'orientacoes' && <Orientacoes onSair={() => setTela('inicio')} />}
        {aberto && tela === 'tutor' && <Tutor onSair={() => setTela('inicio')} />}
      </main>
    </div>
  )
}

function Painel(p: { titulo: string; children: React.ReactNode; onSair: () => void }) {
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-3 text-xl font-bold">{p.titulo}</h2>
      <p className="mb-4">{p.children}</p>
      <button onClick={p.onSair} className="rounded-lg bg-slate-200 px-5 py-3 text-lg">Voltar</button>
    </section>
  )
}

function Entrevista({ onMudou, onSair }: { onMudou: () => void; onSair: () => void }) {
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
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-2 text-2xl font-bold">{p.texto}</h2>
      <p className="mb-1 text-slate-600"><b>Por que perguntamos:</b> {p.porque}</p>
      {p.documento && <p className="mb-4 text-slate-600"><b>Documento necessário:</b> {p.documento}</p>}
      {p.tipo === 'sim_nao' ? (
        <div className="flex gap-3">
          <button onClick={() => enviar(p.id, true)} className="flex-1 rounded-xl bg-teal-700 py-4 text-xl text-white">Sim</button>
          <button onClick={() => enviar(p.id, false)} className="flex-1 rounded-xl bg-slate-300 py-4 text-xl">Não</button>
        </div>
      ) : (
        <div className="flex gap-3">
          <input aria-label="Resposta" inputMode="decimal" value={num} onChange={(e) => setNum(e.target.value)} className="flex-1 rounded-xl border-2 p-3 text-xl" />
          <button disabled={num === '' || isNaN(Number(num)) || Number(num) < 0} onClick={() => enviar(p.id, Number(num))} className="rounded-xl bg-teal-700 px-6 text-xl text-white disabled:opacity-40">Confirmar</button>
        </div>
      )}
      <button onClick={onSair} className="mt-5 text-teal-800 underline">Salvar e voltar ao início</button>
    </section>
  )
}
