import { Fragment, useEffect, useState } from 'react'
import { api } from './api'
import { Icone } from './Icones'

/** Renderizador mínimo de Markdown (títulos, listas, tabelas, **negrito**, `código`, links http).
 * Os textos vêm do próprio app (PRIVACY.md e TERMOS.md), então não há HTML externo. */
function inline(t: string) {
  const partes = t.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g)
  return partes.map((p, i) => {
    if (p.startsWith('**')) return <b key={i}>{p.slice(2, -2)}</b>
    if (p.startsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>
    const l = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p)
    if (l) return /^https:\/\//.test(l[2]) ? <a key={i} href={l[2]} target="_blank" rel="noreferrer" className="link">{l[1]}</a> : <Fragment key={i}>{l[1]}</Fragment>
    return <Fragment key={i}>{p}</Fragment>
  })
}

export function Md({ texto }: { texto: string }) {
  const linhas = texto.split('\n')
  const out: React.ReactNode[] = []
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i]
    if (!l.trim()) continue
    if (l.startsWith('# ')) out.push(<h3 key={i} className="h2 mb-2">{inline(l.slice(2))}</h3>)
    else if (l.startsWith('## ')) out.push(<h4 key={i} className="h3 mb-1 mt-4">{inline(l.slice(3))}</h4>)
    else if (l.startsWith('> ')) out.push(<p key={i} className="alert alert-warn my-2">{inline(l.slice(2))}</p>)
    else if (l.startsWith('|')) {
      const tab: string[] = []
      while (i < linhas.length && linhas[i].startsWith('|')) tab.push(linhas[i++])
      i--
      const cel = (r: string) => r.split('|').slice(1, -1).map((c) => c.trim())
      out.push(
        <div key={i} className="tabela"><table><thead><tr>{cel(tab[0]).map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead>
          <tbody>{tab.slice(2).map((r, j) => <tr key={j}>{cel(r).map((c, k) => <td key={k}>{inline(c)}</td>)}</tr>)}</tbody></table></div>)
    } else if (/^(- |\d+\. )/.test(l)) {
      const itens: string[] = []
      while (i < linhas.length && /^(- |\d+\. )/.test(linhas[i])) itens.push(linhas[i++].replace(/^(- |\d+\. )/, ''))
      i--
      out.push(<ul key={i} className="my-2 list-disc pl-6">{itens.map((t, k) => <li key={k}>{inline(t)}</li>)}</ul>)
    } else out.push(<p key={i} className="my-2">{inline(l)}</p>)
  }
  return <div className="legal">{out}</div>
}

function useTextos() {
  const [t, setT] = useState<{ versao: string; privacidade: string; termos: string } | null>(null)
  useEffect(() => { void api.juridico().then(setT).catch(() => setT({ versao: '', privacidade: '', termos: '' })) }, [])
  return t
}

export function AceiteTermos({ onOk }: { onOk: () => void }) {
  const t = useTextos()
  const [ok, setOk] = useState(false)
  const [msg, setMsg] = useState('')
  const aceitar = async () => { try { await api.consentir('termos'); onOk() } catch { setMsg('Não consegui registrar o aceite. Tente de novo.') } }
  return (
    <section className="card">
      <div className="lock"><Icone nome="config" tam={28} /></div>
      <h2 className="h2 mb-2">Antes de começar</h2>
      <p className="mb-3">O IR Fácil AI é um projeto independente: não é da Receita Federal, não envia sua declaração e não substitui um contador. Seus dados ficam <b>só neste computador</b>, cifrados, e você pode apagá-los quando quiser.</p>
      <details className="item mb-2"><summary className="cursor-pointer font-semibold">Ler os Termos de Uso</summary>{t && <Md texto={t.termos} />}</details>
      <details className="item mb-4"><summary className="cursor-pointer font-semibold">Ler a Política de Privacidade</summary>{t && <Md texto={t.privacidade} />}</details>
      <label className="check mb-4"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> <span>Li e aceito os Termos de Uso e a Política de Privacidade.</span></label>
      {msg && <p role="alert" className="alert alert-crit mb-3">{msg}</p>}
      <button disabled={!ok} onClick={aceitar} className="btn btn-primary">Aceitar e continuar</button>
    </section>
  )
}

export function TextosLegais({ onSair }: { onSair: () => void }) {
  const t = useTextos()
  return (
    <section className="card">
      <h2 className="h2 mb-3">Termos e Política de Privacidade</h2>
      {!t ? <p>Carregando…</p> : (
        <>
          <p className="mb-3 text-sm text-muted">Versão {t.versao}</p>
          <details className="item mb-2" open><summary className="cursor-pointer font-semibold">Termos de Uso</summary><Md texto={t.termos} /></details>
          <details className="item mb-2"><summary className="cursor-pointer font-semibold">Política de Privacidade</summary><Md texto={t.privacidade} /></details>
        </>
      )}
      <button onClick={onSair} className="btn btn-quiet mt-4">Voltar</button>
    </section>
  )
}

export function ConsentimentoSensivel({ onOk }: { onOk: () => void }) {
  const [ok, setOk] = useState(false)
  const dar = async () => { await api.consentir('dados_sensiveis'); onOk() }
  return (
    <div className="item mb-4">
      <h3 className="h3 mb-2">Seu consentimento para ler documentos</h3>
      <p className="mb-2">Seus documentos podem conter <b>dados sensíveis</b>, como despesas médicas e plano de saúde. Para ler um documento, o app precisa do seu consentimento específico.</p>
      <ul className="mb-3 list-disc pl-6 text-sm">
        <li>A leitura é feita só neste computador; nada é enviado para a internet.</li>
        <li>O arquivo original não é copiado: o app guarda só os dados extraídos, cifrados (CPF mascarado).</li>
        <li>Você confirma cada dado lido e pode apagar tudo em "Configurações e privacidade".</li>
      </ul>
      <label className="check mb-3"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> <span>Consinto que o IR Fácil AI leia meus documentos, inclusive dados de saúde, para organizar minha declaração.</span></label>
      <button disabled={!ok} onClick={dar} className="btn btn-primary">Dar consentimento</button>
    </div>
  )
}
