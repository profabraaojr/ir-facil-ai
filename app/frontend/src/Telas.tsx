import { useCallback, useEffect, useState } from 'react'
import { ConsentimentoSensivel } from './Juridico'
import { Icone } from './Icones'
import { api, type Apontamento, type Documento, ErroApi, type Guia, type Orientacao } from './api'

const real = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const TIPOS: Record<string, string> = {
  informe_rendimentos: 'Informe de rendimentos', informe_bancario: 'Informe bancário',
  recibo_medico: 'Recibo médico', comprovante_educacao: 'Comprovante de educação',
  previdencia: 'Previdência', desconhecido: 'Tipo não identificado',
}

export function Desbloqueio({ onOk, recuperacao = false, email = null, onEsqueci, onRedefinir }: {
  onOk: () => void; recuperacao?: boolean; email?: string | null; onEsqueci?: () => void; onRedefinir?: () => void
}) {
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState('')
  const entrar = async () => {
    try { await api.desbloquear(senha); onOk() }
    catch (e) { setMsg(e instanceof ErroApi && e.status === 403 ? 'Senha incorreta. Esqueceu? Toque em "Esqueci minha senha".' : 'Use pelo menos 12 caracteres.') }
  }
  return (
    <section className="card">
      <div className="lock"><Icone nome="cadeado" tam={28} /></div>
      <h2 className="h2 mb-2">Seu perfil local</h2>
      <p className="mb-4">Crie ou digite a senha que protege seus dados neste computador. Ela não é guardada em lugar nenhum.
        {recuperacao ? ' Se esquecer, use "Esqueci minha senha" com a chave enviada ao seu e-mail.' : ' Esta senha ainda não tem recuperação por e-mail: depois de entrar, ative-a.'}</p>
      <label className="label" htmlFor="senha-perfil">Senha</label>
      <input id="senha-perfil" type="password" autoFocus value={senha} onChange={(e) => setSenha(e.target.value)}
        className="input mb-3" />
      {msg && <p role="alert" className="alert alert-crit mb-3">{msg}</p>}
      <button onClick={entrar} className="btn btn-primary">Entrar</button>
      {onEsqueci && (
        <button onClick={onEsqueci} className="link link-strong ml-4">Esqueci minha senha{recuperacao && email ? ` (chave enviada para ${email})` : ''}</button>
      )}
      {onRedefinir && (
        <p className="mt-5 text-sm text-muted">Perdeu a senha e a chave? <button onClick={onRedefinir} className="link-danger">Redefinir tudo e começar do zero</button></p>
      )}
    </section>
  )
}

function ChaveGerada({ r, onFim, rotulo }: { r: { chave: string; enviado: boolean; erro: string | null }; onFim: () => void; rotulo: string }) {
  const [copiada, setCopiada] = useState(false)
  return (
    <div>
      <p className="mb-2 font-semibold">Sua chave de recuperação — aparece só agora:</p>
      <p aria-label="Chave de recuperação" className="keybox mb-3">{r.chave}</p>
      {r.enviado
        ? <p role="status" className="alert alert-ok mb-3">✔ Também enviei esta chave para o seu e-mail.</p>
        : <p role="alert" className="alert alert-warn mb-3">{r.erro ?? 'Não enviei por e-mail.'} Anote a chave ou copie para um local seguro: sem ela e sem a senha, os dados não podem ser recuperados.</p>}
      <p className="mb-3 text-sm text-muted">Quem tiver esta chave e o arquivo de dados deste computador consegue abrir seus dados. Não compartilhe.</p>
      <button onClick={async () => { await navigator.clipboard?.writeText(r.chave); setCopiada(true) }} className="btn btn-quiet mr-2">{copiada ? 'Copiada' : 'Copiar chave'}</button>
      <button onClick={onFim} className="btn btn-primary">{rotulo}</button>
    </div>
  )
}

export function RedefinirTudo({ onFeito, onVoltar }: { onFeito: () => void; onVoltar: () => void }) {
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState('')
  const apagar = async () => {
    try { await api.redefinir(texto); onFeito() }
    catch (e) { setMsg(e instanceof ErroApi && e.status === 409 ? 'Feche outros programas que estejam usando o perfil e tente de novo.' : 'Não consegui redefinir. Digite APAGAR para confirmar.') }
  }
  return (
    <section className="card card-danger">
      <h2 className="h2 mb-2 text-crit">Redefinir tudo</h2>
      <p className="mb-3">Isso apaga <b>neste computador</b> o perfil, todas as respostas, documentos lidos, a senha e a chave de recuperação. <b>Não dá para desfazer</b> e ninguém consegue recuperar depois. Seus arquivos originais nas pastas não são tocados.</p>
      <label className="label" htmlFor="confirma-apagar">Para confirmar, digite APAGAR</label>
      <input id="confirma-apagar" value={texto} onChange={(e) => setTexto(e.target.value)} className="input mb-3" />
      {msg && <p role="alert" className="alert alert-crit mb-3">{msg}</p>}
      <button disabled={texto.trim().toUpperCase() !== 'APAGAR'} onClick={apagar} className="btn btn-danger mr-3">Apagar tudo</button>
      <button onClick={onVoltar} className="btn btn-quiet">Cancelar</button>
    </section>
  )
}

export function Recuperar({ onOk, onVoltar, email, ativa = true, onRedefinir }: { onOk: () => void; onVoltar: () => void; email?: string | null; ativa?: boolean; onRedefinir?: () => void }) {
  const [chave, setChave] = useState('')
  const [nova, setNova] = useState('')
  const [msg, setMsg] = useState('')
  const [res, setRes] = useState<{ chave: string; enviado: boolean; erro: string | null } | null>(null)
  const enviar = async () => {
    try { setRes(await api.recuperar(chave, nova)); setMsg('') }
    catch (e) { setMsg(e instanceof ErroApi && e.status === 403 ? 'Chave de recuperação inválida.' : 'Use uma nova senha com pelo menos 12 caracteres.') }
  }
  return (
    <section className="card">
      <h2 className="h2 mb-2">Esqueci minha senha</h2>
      {!ativa ? (
        <>
          <p className="mb-3">Este perfil <b>não tem recuperação por e-mail ativada</b>, então não existe chave para reabrir os dados. A senha não é guardada em lugar nenhum e ninguém, nem o projeto, consegue recuperá-la.</p>
          <p className="mb-4">Se lembrar a senha, volte e tente de novo. Caso contrário, você pode apagar este perfil e começar do zero.</p>
          <button onClick={onVoltar} className="btn btn-primary mr-3">Tentar a senha de novo</button>
          {onRedefinir && <button onClick={onRedefinir} className="btn btn-outline-danger">Apagar tudo e começar do zero</button>}
        </>
      ) : res ? (
        <>
          <p className="mb-3">Pronto: seus dados foram mantidos e a nova senha já vale. A chave anterior deixou de funcionar; guarde esta nova.</p>
          <ChaveGerada r={res} onFim={onOk} rotulo="Guardei, continuar" />
        </>
      ) : (
        <>
          <p className="mb-4">Digite a chave de recuperação{email ? ` enviada para ${email}` : ''} e escolha uma nova senha.</p>
          <label className="label" htmlFor="chave-rec">Chave de recuperação</label>
          <input id="chave-rec" value={chave} onChange={(e) => setChave(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
            className="input input-mono mb-3" />
          <label className="label" htmlFor="nova-senha">Nova senha (mínimo 12 caracteres)</label>
          <input id="nova-senha" type="password" value={nova} onChange={(e) => setNova(e.target.value)} className="input mb-3" />
          {msg && <p role="alert" className="alert alert-crit mb-3">{msg}</p>}
          <button disabled={!chave || nova.length < 8} onClick={enviar} className="btn btn-primary mr-3">Recuperar</button>
          <button onClick={onVoltar} className="btn btn-quiet">Voltar</button>
          {onRedefinir && <p className="mt-4 text-sm text-muted">Perdeu a chave também? <button onClick={onRedefinir} className="link-danger">Apagar tudo e começar do zero</button></p>}
        </>
      )}
    </section>
  )
}

const PRESETS = { Gmail: { servidor: 'smtp.gmail.com', porta: 587 }, Outlook: { servidor: 'smtp-mail.outlook.com', porta: 587 } }

export function ConfigurarRecuperacao({ onFim, onPular }: { onFim: () => void; onPular?: () => void }) {
  const [email, setEmail] = useState('')
  const [smtp, setSmtp] = useState({ servidor: '', porta: 587, usuario: '', senha: '' })
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [res, setRes] = useState<{ chave: string; enviado: boolean; erro: string | null } | null>(null)
  const usarSmtp = smtp.servidor !== ''
  const gerar = async () => {
    setOcupado(true)
    try { setRes(await api.configurarRecuperacao(email, usarSmtp ? { ...smtp, usuario: smtp.usuario || email } : undefined)); setMsg('') }
    catch { setMsg('Confira o e-mail e os dados do servidor.') }
    finally { setOcupado(false) }
  }
  const campo = (id: string, rotulo: string, valor: string | number, set: (v: string) => void, tipo = 'text') => (
    <>
      <label className="label" htmlFor={id}>{rotulo}</label>
      <input id={id} type={tipo} value={valor} onChange={(e) => set(e.target.value)} className="input mb-3" />
    </>
  )
  return (
    <section className="card">
      <h2 className="h2 mb-2">Recuperação de senha por e-mail</h2>
      {res ? <ChaveGerada r={res} onFim={onFim} rotulo="Guardei a chave" /> : (
        <>
          <p className="mb-3">Vou gerar uma <b>chave de recuperação</b> e mandar para o seu e-mail. Se esquecer a senha, ela reabre seus dados sem perder nada. Tudo continua só neste computador: o e-mail sai direto do seu provedor, sem servidor do projeto.</p>
          {campo('rec-email', 'Seu e-mail', email, setEmail, 'email')}
          <details className="item mb-3">
            <summary className="cursor-pointer font-semibold">Enviar automaticamente (opcional)</summary>
            <p className="my-2 text-sm text-muted">Use uma <b>senha de app</b> do seu provedor, não a senha normal. Sem isto eu só mostro a chave na tela, para você anotar.</p>
            <div className="mb-2 flex gap-2">
              {Object.entries(PRESETS).map(([nome, v]) => (
                <button key={nome} type="button" onClick={() => setSmtp({ ...smtp, ...v })} className="btn btn-quiet btn-sm">{nome}</button>
              ))}
            </div>
            {campo('smtp-servidor', 'Servidor SMTP', smtp.servidor, (v) => setSmtp({ ...smtp, servidor: v }))}
            {campo('smtp-porta', 'Porta (587 ou 465)', smtp.porta, (v) => setSmtp({ ...smtp, porta: Number(v) || 0 }))}
            {campo('smtp-usuario', 'Usuário do servidor (padrão: o mesmo e-mail)', smtp.usuario, (v) => setSmtp({ ...smtp, usuario: v }))}
            {campo('smtp-senha', 'Senha de app', smtp.senha, (v) => setSmtp({ ...smtp, senha: v }), 'password')}
          </details>
          {msg && <p role="alert" className="alert alert-crit mb-3">{msg}</p>}
          <button disabled={!email || ocupado || (usarSmtp && !smtp.senha)} onClick={gerar} className="btn btn-primary mr-3">{ocupado ? 'Gerando…' : 'Gerar e enviar a chave'}</button>
          {onPular && <button onClick={onPular} className="link">Agora não</button>}
        </>
      )}
    </section>
  )
}

export function Documentos({ onMudou, onSair }: { onMudou: () => void; onSair: () => void }) {
  const [consentido, setConsentido] = useState<boolean | null>(null)
  useEffect(() => { void api.consentimento().then((c) => setConsentido(c.dados_sensiveis)).catch(() => setConsentido(false)) }, [])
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
    <section className="card">
      <h2 className="h2 mb-3">Organizar meus documentos</h2>
      {consentido === false && <ConsentimentoSensivel onOk={() => setConsentido(true)} />}
      <p className="mb-3">Só leio as pastas que você autorizar. Nenhum arquivo sai do seu computador.</p>
      <div className="mb-3 flex gap-2">
        <input aria-label="Caminho da pasta" placeholder="Ex.: C:\Users\você\Documentos\IR" value={nova}
          onChange={(e) => setNova(e.target.value)} className="input flex-1" />
        <button disabled={!nova} onClick={autorizar} className="btn btn-primary">Autorizar pasta</button>
      </div>
      {pastas.length > 0 && <p className="mb-3 text-sm text-muted">Pastas autorizadas: {pastas.join('; ')}</p>}
      {msg && <p role="status" className="alert alert-ok mb-3">{msg}</p>}
      {arquivos.length > 0 && (
        <>
          <h3 className="h3 mb-1">Arquivos encontrados</h3>
          <ul className="mb-4 max-h-40 overflow-auto text-sm">
            {arquivos.map((a) => (
              <li key={a} className="row">
                <span className="truncate pr-2">{a}</span>
                <button onClick={() => analisar(a)} className="btn btn-quiet btn-sm">Ler</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="h3 mb-1">Documentos lidos ({docs.length})</h3>
      {docs.map((d) => (
        <article key={d.sha256} className="item mb-3">
          <p className="font-semibold">{TIPOS[d.dados.tipo] ?? d.dados.tipo} — {d.arquivo}</p>
          <p className="text-sm">Ano: {d.dados.ano_calendario ?? '?'} · CPF: {d.dados.titular_cpf_mascarado ?? '?'} · CNPJ: {d.dados.fonte_cnpj ?? '?'}</p>
          <p className="text-sm">Valores lidos: {d.dados.valores.map(real).join(', ') || 'nenhum'} · Confiança {Math.round(d.dados.confianca * 100)}%</p>
          {d.dados.alertas.map((a) => <p key={a} className="text-sm text-aviso">⚠ {a}</p>)}
          {d.confirmado ? <p className="font-semibold text-ok">✔ Confirmado por você</p>
            : <button onClick={() => confirmar(d.sha256)} className="btn btn-primary btn-sm mt-2">Conferi com o original: confirmar</button>}
        </article>
      ))}
      <button onClick={onSair} className="btn btn-quiet mt-2">Voltar</button>
    </section>
  )
}

const COR = { VERDE: 'finding-ok', AMARELO: 'finding-warn', VERMELHO: 'finding-crit' }
const PILULA = { VERDE: ['pill-ok', '✔ Conferido'], AMARELO: ['pill-warn', '! Atenção'], VERMELHO: ['pill-crit', '✖ Problema'] } as const

export function Auditoria({ onSair }: { onSair: () => void }) {
  const [itens, setItens] = useState<Apontamento[]>([])
  const [aviso, setAviso] = useState('')
  useEffect(() => { void api.auditoria().then((r) => { setItens(r.apontamentos); setAviso(r.aviso) }) }, [])
  return (
    <section className="card">
      <h2 className="h2 mb-3">Pendências e conferência</h2>
      {itens.length === 0 && <p>Nada a mostrar ainda.</p>}
      {itens.map((i, n) => (
        <article key={n} className={`finding mb-3 ${COR[i.nivel]}`}>
          <p className="mb-1"><span className={`pill ${PILULA[i.nivel][0]} mr-2`}>{PILULA[i.nivel][1]}</span><b>{i.problema}</b></p>
          <p className="text-sm">{i.motivo}</p>
          <p className="text-sm"><b>O que fazer:</b> {i.orientacao}</p>
        </article>
      ))}
      <p className="mt-3 text-sm text-muted">{aviso}</p>
      <button onClick={onSair} className="btn btn-quiet mt-3">Voltar</button>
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
    <section className="card">
      <h2 className="h2 mb-3">Orientações fiscais</h2>
      <div className="mb-3 flex gap-2">
        <input aria-label="Sua pergunta" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: onde pego o informe do INSS?" className="input flex-1" />
        <button disabled={!q || ocupado} onClick={perguntar} className="btn btn-primary">{ocupado ? 'Pensando…' : 'Perguntar'}</button>
      </div>
      {r && <p className="alert alert-ok mb-4 whitespace-pre-wrap">{r.resposta}<br /><small>{r.usou_ia ? 'Resposta gerada por IA local a partir de fontes oficiais. Confira no link.' : 'Resposta direta das fontes oficiais.'}</small></p>}
      <h3 className="h3 mb-2">Como conseguir seus documentos</h3>
      {guias.map((g) => (
        <article key={g.titulo} className="item mb-2">
          <p className="font-semibold">{g.titulo}</p><p className="text-sm">{g.texto}</p>
          {g.links.map((l) => <a key={l.id} href={l.url} target="_blank" rel="noreferrer" className="link block text-sm">{l.titulo}</a>)}
        </article>
      ))}
      <button onClick={onSair} className="btn btn-quiet mt-2">Voltar</button>
    </section>
  )
}

export function Tutor({ onSair }: { onSair: () => void }) {
  const [auth, setAuth] = useState(false)
  const [o, setO] = useState<Orientacao | null>(null)
  const [msg, setMsg] = useState('')
  const [img, setImg] = useState<string | null>(null)
  const [dim, setDim] = useState<{ w: number; h: number } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [solto, setSolto] = useState(false)
  const ver = async () => { try { setO(await api.tutorOrientar()); setMsg('') } catch { setMsg('Não consegui ler a tela agora.') } }
  const carregar = (f: File | null | undefined) => {
    if (!f) return
    if (!f.type.startsWith('image/')) { setMsg('Use um print em imagem (PNG ou JPG).'); return }
    if (f.size > 10 * 1024 * 1024) { setMsg('O print tem mais de 10 MB. Recorte só a parte da tela que importa.'); return }
    const r = new FileReader()
    r.onload = () => { setImg(String(r.result)); setO(null); setMsg('') }
    r.readAsDataURL(f)
  }
  const analisar = async () => {
    if (!img) return
    setOcupado(true)
    try { setO(await api.tutorOrientarImagem(img)); setMsg('') }
    catch (e) {
      setMsg(e instanceof ErroApi && e.status === 503 ? 'Não consegui ler o texto do print. Instale o Tesseract OCR (veja o guia de instalação).'
        : e instanceof ErroApi && e.status === 422 ? 'Este arquivo não parece um print válido (PNG, JPG ou WEBP, até 10 MB).'
        : 'Não consegui analisar o print agora.')
    } finally { setOcupado(false) }
  }
  const d = o?.destaque
  return (
    <section className="card" onPaste={(e) => carregar(Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/')))}>
      <h2 className="h2 mb-3">Tutor de tela</h2>
      <p className="mb-3">Eu só <b>olho</b> a janela que estiver aberta e explico o que fazer. Não clico, não digito e não envio nada. Telas de login, senha, código ou certificado eu não leio.</p>
      {!auth
        ? <button onClick={async () => { await api.tutorAutorizar(); setAuth(true) }} className="btn btn-primary">Autorizar leitura da tela</button>
        : <div className="flex gap-2">
            <button onClick={ver} className="btn btn-primary">Olhar minha tela agora</button>
            <button onClick={async () => { await api.tutorRevogar(); setAuth(false); setO(null) }} className="btn btn-quiet">Parar de olhar</button>
          </div>}

      <h3 className="h3 mb-2 mt-6">Ou anexe um print da tela</h3>
      <div className={`drop ${solto ? 'drop-on' : ''}`} onDragOver={(e) => { e.preventDefault(); setSolto(true) }} onDragLeave={() => setSolto(false)}
        onDrop={(e) => { e.preventDefault(); setSolto(false); carregar(e.dataTransfer.files[0]) }}>
        <p className="mb-2"><b>Arraste o print até aqui</b>, escolha um arquivo ou cole com <kbd>Ctrl</kbd> + <kbd>V</kbd>.</p>
        <p className="mb-3 text-sm text-muted">Dica: aperte <kbd>Win</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd>, selecione a parte da tela e depois cole aqui.</p>
        <input id="print-arquivo" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" className="sr-only" onChange={(e) => { carregar(e.target.files?.[0]); e.target.value = '' }} />
        <label htmlFor="print-arquivo" className="btn btn-quiet">Escolher print</label>
      </div>
      {img && (
        <div className="mt-4">
          <div className="shot">
            <img src={img} alt="Print anexado" onLoad={(e) => setDim({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
            {d && dim && <span className="shot-box" style={{ left: `${(d.x / dim.w) * 100}%`, top: `${(d.y / dim.h) * 100}%`, width: `${(d.w / dim.w) * 100}%`, height: `${(d.h / dim.h) * 100}%` }} />}
          </div>
          <p className="my-2 text-sm text-muted">O print é lido só no seu computador e não é guardado.</p>
          <button onClick={analisar} disabled={ocupado} className="btn btn-primary mr-2">{ocupado ? 'Lendo…' : 'Analisar este print'}</button>
          <button onClick={() => { setImg(null); setO(null); setDim(null) }} className="btn btn-quiet">Remover</button>
        </div>
      )}

      {msg && <p role="alert" className="alert alert-crit mt-3">{msg}</p>}
      {o && (
        <div className={`alert mt-4 ${o.bloqueada ? 'alert-warn' : 'alert-ok'}`}>
          <p className="font-semibold">{o.mensagem}</p><p className="mt-1"><b>Próximo passo:</b> {o.proximo_passo}</p>
          {o.erros_na_tela.map((e) => <p key={e} className="text-sm text-crit">⚠ {e}</p>)}
          <p className="mt-1 text-xs text-muted">Leitura por {o.fonte === 'print' ? 'print anexado (reconhecimento de texto)' : o.fonte === 'ocr' ? 'reconhecimento de texto (OCR)' : 'acessibilidade do Windows'}.</p>
        </div>
      )}
      <button onClick={onSair} className="btn btn-quiet mt-4">Voltar</button>
    </section>
  )
}

export function Privacidade({ onSair, onRecuperacao, onRedefinir, onJuridico }: { onSair: () => void; onRecuperacao?: () => void; onRedefinir?: () => void; onJuridico?: () => void }) {
  const [exp, setExp] = useState('')
  const exportar = async () => {
    try {
      const dados = await api.exportar()
      const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url; a.download = 'irfacil-meus-dados.json'; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      setExp('Arquivo gerado: irfacil-meus-dados.json (veja a pasta Downloads). Ele contém seus dados sem cifra: guarde com cuidado.')
    } catch { setExp('Não consegui exportar agora.') }
  }
  const [feito, setFeito] = useState(false)
  const [conf, setConf] = useState(false)
  return (
    <section className="card">
      <h2 className="h2 mb-3">Configurações e privacidade</h2>
      <ul className="mb-4 list-disc pl-6">
        <li>Seus dados ficam só neste computador, cifrados.</li>
        <li>A IA roda no seu computador (Ollama). Nada vai para a internet sem a sua permissão.</li>
        <li>Não há telemetria. Documentos nunca são enviados.</li>
        <li>Se você ativar a recuperação por e-mail, só a chave de recuperação é enviada, ao seu próprio e-mail.</li>
      </ul>
      {onRecuperacao && <button onClick={onRecuperacao} className="btn btn-primary mb-4 mr-3">Configurar / trocar chave de recuperação por e-mail</button>}
      {feito ? <p className="font-semibold text-ok">Dados da declaração apagados.</p>
        : !conf ? <button onClick={() => setConf(true)} className="btn btn-danger">Apagar os dados da minha declaração</button>
        : <div><p className="mb-2 font-semibold">Isso apaga respostas e documentos lidos e não pode ser desfeito.</p>
            <button onClick={async () => { await api.excluir(); setFeito(true) }} className="btn btn-danger mr-2">Sim, apagar</button>
            <button onClick={() => setConf(false)} className="btn btn-quiet">Cancelar</button></div>}
      <div className="mb-3 flex flex-wrap gap-2">
        {onJuridico && <button onClick={onJuridico} className="btn btn-quiet">Termos e Política de Privacidade</button>}
        <button onClick={exportar} className="btn btn-quiet">Exportar meus dados (JSON)</button>
      </div>
      {exp && <p role="status" className="alert alert-ok mb-3">{exp}</p>}
      {onRedefinir && <div className="mt-3"><button onClick={onRedefinir} className="btn btn-outline-danger">Redefinir tudo (apaga perfil, senha e chave)</button></div>}
      <div><button onClick={onSair} className="btn btn-quiet mt-4">Voltar</button></div>
    </section>
  )
}
