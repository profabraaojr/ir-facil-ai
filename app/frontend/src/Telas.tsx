import { useCallback, useEffect, useState } from 'react'
import { api, type Apontamento, type Documento, ErroApi, type Guia, type Orientacao } from './api'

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

export function Orientacoes({ onSair }: { onSair: () => void }) {
  const [guias, setGuias] = useState<Guia[]>([])
  const [q, setQ] = useState('')
  const [r, setR] = useState<{ resposta: string; usou_ia: boolean } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { void api.guias().then((g) => setGuias(Object.values(g))) }, [])
  const perguntar = async () => { setOcupado(true); try { setR(await api.assistente(q)) } finally { setOcupado(false) } }
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-3 text-2xl font-bold">Orientações fiscais</h2>
      <div className="mb-3 flex gap-2">
        <input aria-label="Sua pergunta" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: onde pego o informe do INSS?" className="flex-1 rounded-xl border-2 p-3" />
        <button disabled={!q || ocupado} onClick={perguntar} className="rounded-xl bg-teal-700 px-5 text-white disabled:opacity-40">{ocupado ? 'Pensando…' : 'Perguntar'}</button>
      </div>
      {r && <p className="mb-4 whitespace-pre-wrap rounded bg-teal-50 p-3">{r.resposta}<br /><small>{r.usou_ia ? 'Resposta gerada por IA local a partir de fontes oficiais. Confira no link.' : 'Resposta direta das fontes oficiais.'}</small></p>}
      <h3 className="mb-2 font-bold">Como conseguir seus documentos</h3>
      {guias.map((g) => (
        <article key={g.titulo} className="mb-2 rounded-xl border p-3">
          <p className="font-semibold">{g.titulo}</p><p className="text-sm">{g.texto}</p>
          {g.links.map((l) => <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="block text-sm text-teal-800 underline">{l.titulo}</a>)}
        </article>
      ))}
      <button onClick={onSair} className="mt-2 rounded-lg bg-slate-200 px-5 py-3 text-lg">Voltar</button>
    </section>
  )
}

export function Tutor({ onSair }: { onSair: () => void }) {
  const [auth, setAuth] = useState(false)
  const [o, setO] = useState<Orientacao | null>(null)
  const [msg, setMsg] = useState('')
  const ver = async () => { try { setO(await api.tutorOrientar()); setMsg('') } catch { setMsg('Não consegui ler a tela agora.') } }
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-3 text-2xl font-bold">Tutor de tela</h2>
      <p className="mb-3">Eu só <b>olho</b> a janela que estiver aberta e explico o que fazer. Não clico, não digito e não envio nada. Telas de login, senha, código ou certificado eu não leio.</p>
      {!auth
        ? <button onClick={async () => { await api.tutorAutorizar(); setAuth(true) }} className="rounded-xl bg-teal-700 px-6 py-3 text-xl text-white">Autorizar leitura da tela</button>
        : <div className="flex gap-2">
            <button onClick={ver} className="rounded-xl bg-teal-700 px-6 py-3 text-xl text-white">Olhar minha tela agora</button>
            <button onClick={async () => { await api.tutorRevogar(); setAuth(false); setO(null) }} className="rounded-xl bg-slate-200 px-6 py-3 text-xl">Parar de olhar</button>
          </div>}
      {msg && <p role="alert" className="mt-3 text-red-700">{msg}</p>}
      {o && (
        <div className={`mt-4 rounded-xl border-l-8 p-3 ${o.bloqueada ? 'border-amber-600 bg-amber-100' : 'border-teal-600 bg-teal-50'}`}>
          <p className="font-semibold">{o.mensagem}</p><p className="mt-1"><b>Próximo passo:</b> {o.proximo_passo}</p>
          {o.erros_na_tela.map((e) => <p key={e} className="text-sm text-red-800">⚠ {e}</p>)}
          <p className="mt-1 text-xs text-slate-500">Leitura por {o.fonte === 'ocr' ? 'reconhecimento de texto (OCR)' : 'acessibilidade do Windows'}.</p>
        </div>
      )}
      <button onClick={onSair} className="mt-4 rounded-lg bg-slate-200 px-5 py-3 text-lg">Voltar</button>
    </section>
  )
}

export function Privacidade({ onSair }: { onSair: () => void }) {
  const [feito, setFeito] = useState(false)
  const [conf, setConf] = useState(false)
  return (
    <section className="rounded-xl bg-white p-6 shadow">
      <h2 className="mb-3 text-2xl font-bold">Configurações e privacidade</h2>
      <ul className="mb-4 list-disc pl-6">
        <li>Seus dados ficam só neste computador, cifrados.</li>
        <li>A IA roda no seu computador (Ollama). Nada vai para a internet sem a sua permissão.</li>
        <li>Não há telemetria. Documentos nunca são enviados.</li>
      </ul>
      {feito ? <p className="font-semibold text-teal-800">Dados da declaração apagados.</p>
        : !conf ? <button onClick={() => setConf(true)} className="rounded-xl bg-red-700 px-5 py-3 text-white">Apagar os dados da minha declaração</button>
        : <div><p className="mb-2 font-semibold">Isso apaga respostas e documentos lidos e não pode ser desfeito.</p>
            <button onClick={async () => { await api.excluir(); setFeito(true) }} className="mr-2 rounded-xl bg-red-700 px-5 py-3 text-white">Sim, apagar</button>
            <button onClick={() => setConf(false)} className="rounded-xl bg-slate-200 px-5 py-3">Cancelar</button></div>}
      <div><button onClick={onSair} className="mt-4 rounded-lg bg-slate-200 px-5 py-3 text-lg">Voltar</button></div>
    </section>
  )
}
