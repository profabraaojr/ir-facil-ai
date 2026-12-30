import { useCallback, useEffect, useState } from 'react'
import { api, type Apontamento, type Documento, ErroApi } from './api'

const real = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const TIPOS: Record<string, string> = {
  informe_rendimentos: 'Informe de rendimentos', informe_bancario: 'Informe bancário',
  recibo_medico: 'Recibo médico', comprovante_educacao: 'Comprovante de educação',
  previdencia: 'Previdência', desconhecido: 'Tipo não identificado',
}

export function Desbloqueio({ onOk }: { onOk: () => void }) {
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState('')
  const entrar = async () => {
    try { await api.desbloquear(senha); onOk() }
    catch (e) { setMsg(e instanceof ErroApi && e.status === 403 ? 'Senha incorreta.' : 'Use pelo menos 8 caracteres.') }
  }
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-2 text-2xl font-bold">Seu perfil local</h2>
      <p className="mb-4">Crie ou digite a senha que protege seus dados neste computador. Ela não é guardada em lugar nenhum: se você esquecer, não há como recuperar.</p>
      <input type="password" aria-label="Senha" value={senha} onChange={(e) => setSenha(e.target.value)}
        className="mb-3 w-full rounded-xl border-2 p-3 text-xl" />
      {msg && <p role="alert" className="mb-3 text-red-700">{msg}</p>}
      <button onClick={entrar} className="rounded-xl bg-teal-700 px-6 py-3 text-xl text-white">Entrar</button>
    </section>
  )
}

export function Documentos({ onMudou, onSair }: { onMudou: () => void; onSair: () => void }) {
  const [pastas, setPastas] = useState<string[]>([])
  const [arquivos, setArquivos] = useState<string[]>([])
  const [docs, setDocs] = useState<Documento[]>([])
  const [nova, setNova] = useState('')
  const [msg, setMsg] = useState('')
  const carregar = useCallback(async () => {
    setPastas((await api.pastas()).pastas); setArquivos((await api.arquivos()).arquivos); setDocs(await api.documentos())
  }, [])
  useEffect(() => { void carregar() }, [carregar])
  const autorizar = async () => {
    try { await api.autorizarPasta(nova); setNova(''); setMsg(''); await carregar() } catch { setMsg('Pasta não encontrada.') }
  }
  const analisar = async (c: string) => {
    try { const r = await api.analisar(c); setMsg(r.duplicado ? 'Este documento já estava na lista.' : 'Documento lido. Confira os dados abaixo.') }
    catch { setMsg('Não consegui ler este arquivo.') }
    await carregar()
  }
  const confirmar = async (h: string) => { await api.confirmar(h); onMudou(); await carregar() }
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-3 text-2xl font-bold">Organizar meus documentos</h2>
      <p className="mb-3">Só leio as pastas que você autorizar. Nenhum arquivo sai do seu computador.</p>
      <div className="mb-3 flex gap-2">
        <input aria-label="Caminho da pasta" placeholder="Ex.: C:\Users\você\Documentos\IR" value={nova}
          onChange={(e) => setNova(e.target.value)} className="flex-1 rounded-xl border-2 p-3" />
        <button disabled={!nova} onClick={autorizar} className="rounded-xl bg-teal-700 px-5 text-white disabled:opacity-40">Autorizar pasta</button>
      </div>
      {pastas.length > 0 && <p className="mb-3 text-sm text-slate-600">Pastas autorizadas: {pastas.join('; ')}</p>}
      {msg && <p role="status" className="mb-3 rounded bg-teal-50 p-2">{msg}</p>}
      {arquivos.length > 0 && (
        <>
          <h3 className="mb-1 font-bold">Arquivos encontrados</h3>
          <ul className="mb-4 max-h-40 overflow-auto text-sm">
            {arquivos.map((a) => (
              <li key={a} className="flex items-center justify-between border-b py-1">
                <span className="truncate pr-2">{a}</span>
                <button onClick={() => analisar(a)} className="rounded bg-slate-200 px-3 py-1">Ler</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mb-1 font-bold">Documentos lidos ({docs.length})</h3>
      {docs.map((d) => (
        <article key={d.sha256} className="mb-3 rounded-xl border p-3">
          <p className="font-semibold">{TIPOS[d.dados.tipo] ?? d.dados.tipo} — {d.arquivo}</p>
          <p className="text-sm">Ano: {d.dados.ano_calendario ?? '?'} · CPF: {d.dados.titular_cpf_mascarado ?? '?'} · CNPJ: {d.dados.fonte_cnpj ?? '?'}</p>
          <p className="text-sm">Valores lidos: {d.dados.valores.map(real).join(', ') || 'nenhum'} · Confiança {Math.round(d.dados.confianca * 100)}%</p>
          {d.dados.alertas.map((a) => <p key={a} className="text-sm text-amber-800">⚠ {a}</p>)}
          {d.confirmado ? <p className="font-semibold text-teal-800">✔ Confirmado por você</p>
            : <button onClick={() => confirmar(d.sha256)} className="mt-2 rounded-lg bg-teal-700 px-4 py-2 text-white">Conferi com o original: confirmar</button>}
        </article>
      ))}
      <button onClick={onSair} className="mt-2 rounded-lg bg-slate-200 px-5 py-3 text-lg">Voltar</button>
    </section>
  )
}

const COR = { VERDE: 'bg-green-100 border-green-600', AMARELO: 'bg-amber-100 border-amber-600', VERMELHO: 'bg-red-100 border-red-600' }
const ROTULO = { VERDE: '🟢 Conferido', AMARELO: '🟡 Atenção', VERMELHO: '🔴 Problema' }

export function Auditoria({ onSair }: { onSair: () => void }) {
  const [itens, setItens] = useState<Apontamento[]>([])
  const [aviso, setAviso] = useState('')
  useEffect(() => { void api.auditoria().then((r) => { setItens(r.apontamentos); setAviso(r.aviso) }) }, [])
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-3 text-2xl font-bold">Pendências e conferência</h2>
      {itens.length === 0 && <p>Nada a mostrar ainda.</p>}
      {itens.map((i, n) => (
        <article key={n} className={`mb-3 rounded-xl border-l-8 p-3 ${COR[i.nivel]}`}>
          <p className="font-bold">{ROTULO[i.nivel]}: {i.problema}</p>
          <p className="text-sm">{i.motivo}</p>
          <p className="text-sm"><b>O que fazer:</b> {i.orientacao}</p>
        </article>
      ))}
      <p className="mt-3 text-sm text-slate-600">{aviso}</p>
      <button onClick={onSair} className="mt-3 rounded-lg bg-slate-200 px-5 py-3 text-lg">Voltar</button>
    </section>
  )
}
