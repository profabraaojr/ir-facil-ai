import { useEffect, useRef, useState } from 'react'
import {
  abrirPerfil, criarPerfil, exportarBackup, importarBackup, salvarEstado, SenhaIncorreta,
  type Perfil,
} from './crypto'
import { apagarPerfil, gravarPerfil, lerPerfilGuardado } from './storage'
import { documentosAReunir, progresso, proxima, validar, type Pergunta, type Respostas } from './interview'

export const MIN_SENHA = 12
export const VERSAO_TEXTOS = '2027-01-01'

type Estado = {
  respostas: Respostas
  consentimentoSensivel: boolean
  termosAceitos: string | null
  criadoEm: string
}

type Tela = 'carregando' | 'criar' | 'desbloquear' | 'importar' | 'inicio' | 'entrevista' | 'backup' | 'configuracoes'

const estadoVazio = (): Estado => ({
  respostas: {}, consentimentoSensivel: false, termosAceitos: null, criadoEm: new Date().toISOString(),
})

function baixar(nome: string, conteudo: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}

/** Espera antes de aceitar nova senha: 1, 2, 4... até 60 s (mesma regra do desktop). */
const atrasoSenha = (erros: number) => Math.min(2 ** (erros - 1), 60)

export default function App() {
  const [tela, setTela] = useState<Tela>('carregando')
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [dek, setDek] = useState<CryptoKey | null>(null)
  const [estado, setEstado] = useState<Estado | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    const guardado = lerPerfilGuardado()
    setPerfil(guardado)
    setTela(guardado ? 'desbloquear' : 'criar')
  }, [])

  function bloquear() {
    setDek(null)
    setEstado(null)
    setTela('desbloquear')
  }

  async function persistir(novo: Estado) {
    if (!perfil || !dek) return
    const salvo = await salvarEstado(perfil, dek, novo)
    gravarPerfil(salvo)
    setPerfil(salvo)
    setEstado(novo)
  }

  if (tela === 'carregando') return <Casca><p>Carregando…</p></Casca>

  if (tela === 'criar') {
    return (
      <Criar
        onCriado={(p, k, e) => { setPerfil(p); setDek(k); setEstado(e); setTela('inicio') }}
      />
    )
  }

  if (tela === 'desbloquear' && perfil) {
    return (
      <Desbloquear
        perfil={perfil}
        onAberto={(k, e) => { setDek(k); setEstado(e); setTela('inicio') }}
        onImportar={() => setTela('importar')}
      />
    )
  }

  if (tela === 'importar') {
    return (
      <Casca>
        <ImportarBackup />
        <button className="link" onClick={() => setTela(perfil ? 'desbloquear' : 'criar')}>Voltar</button>
      </Casca>
    )
  }

  if (!estado || !dek || !perfil) return <Casca><p>Desbloqueie o perfil para continuar.</p></Casca>

  if (tela === 'entrevista') {
    return (
      <Entrevista
        estado={estado}
        persistir={persistir}
        voltar={() => setTela('inicio')}
      />
    )
  }

  if (tela === 'backup') {
    return (
      <Backup
        estado={estado}
        voltar={() => setTela('inicio')}
        sucesso={(msg) => { setAviso(msg); setTela('inicio') }}
      />
    )
  }

  if (tela === 'configuracoes') {
    return (
      <Configuracoes
        estado={estado}
        voltar={() => setTela('inicio')}
        apagado={() => { apagarPerfil(); setPerfil(null); setDek(null); setEstado(null); setTela('criar') }}
      />
    )
  }

  const prog = progresso(estado.respostas)
  const docs = documentosAReunir(estado.respostas)
  return (
    <Casca>
      <header className="topo">
        <h1>IR Fácil AI</h1>
        <button className="link" onClick={bloquear}>Bloquear</button>
      </header>
      {aviso && <p className="aviso-ok">{aviso}</p>}
      <section className="cartao">
        <p className="rotulo">Entrevista: {prog.respondidas} de {prog.total} perguntas</p>
        <div className="barra"><div style={{ width: `${prog.total ? (100 * prog.respondidas) / prog.total : 0}%` }} /></div>
        <button className="primario" onClick={() => setTela('entrevista')}>
          {proxima(estado.respostas) ? 'Continuar entrevista' : 'Revisar respostas'}
        </button>
      </section>
      <section className="cartao">
        <h2>Documentos a reunir</h2>
        {docs.length === 0
          ? <p>Nenhum documento pedido até agora. Responda a entrevista para ver a lista.</p>
          : <ul>{docs.map((d) => <li key={d}>{d}</li>)}</ul>}
      </section>
      <section className="cartao alerta">
        <p>As regras de 2027 ainda estão pendentes: o app não calcula imposto nem valores de 2027. Confira sempre no programa oficial da Receita.</p>
      </section>
      <nav className="acoes">
        <button onClick={() => setTela('backup')}>Backup cifrado</button>
        <button onClick={() => setTela('configuracoes')}>Privacidade e dados</button>
      </nav>
    </Casca>
  )
}

function Casca({ children }: { children: React.ReactNode }) {
  return <main className="casca">{children}</main>
}

function Criar({ onCriado }: { onCriado: (p: Perfil, k: CryptoKey, e: Estado) => void }) {
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [termos, setTermos] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  async function criar(ev: React.FormEvent) {
    ev.preventDefault()
    if (senha.length < MIN_SENHA) return setMsg(`Use pelo menos ${MIN_SENHA} caracteres.`)
    if (senha !== confirma) return setMsg('As senhas não conferem.')
    if (!termos) return setMsg('Leia e aceite os Termos e a Política de Privacidade.')
    setOcupado(true)
    const novo: Estado = { ...estadoVazio(), termosAceitos: VERSAO_TEXTOS }
    const { perfil, dek } = await criarPerfil(senha, novo)
    gravarPerfil(perfil)
    onCriado(perfil, dek, novo)
  }

  return (
    <Casca>
      <h1>Criar perfil</h1>
      <p>Seus dados ficam só neste celular, cifrados. A senha não é guardada em lugar nenhum. <strong>Sem a senha, ninguém recupera os dados</strong>, nem o projeto. Faça backup cifrado para não perder nada.</p>
      <form onSubmit={criar} className="formulario">
        <label htmlFor="senha">Senha (mínimo {MIN_SENHA} caracteres)</label>
        <input id="senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <label htmlFor="confirma">Repita a senha</label>
        <input id="confirma" type="password" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} />
        <label className="caixa">
          <input type="checkbox" checked={termos} onChange={(e) => setTermos(e.target.checked)} />
          Li e aceito os <a href="/termos.html" target="_blank" rel="noreferrer">Termos</a> e a <a href="/privacidade.html" target="_blank" rel="noreferrer">Política de Privacidade</a>.
        </label>
        {msg && <p role="alert" className="erro">{msg}</p>}
        <button className="primario" disabled={ocupado}>{ocupado ? 'Criando…' : 'Criar perfil'}</button>
      </form>
    </Casca>
  )
}

function Desbloquear({ perfil, onAberto, onImportar }: {
  perfil: Perfil
  onAberto: (k: CryptoKey, e: Estado) => void
  onImportar: () => void
}) {
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const erros = useRef(0)
  const esperaAte = useRef(0)

  async function abrir(ev: React.FormEvent) {
    ev.preventDefault()
    if (Date.now() < esperaAte.current) {
      return setMsg(`Aguarde ${Math.ceil((esperaAte.current - Date.now()) / 1000)} s antes de tentar de novo.`)
    }
    setOcupado(true)
    try {
      const { dek, estado } = await abrirPerfil(perfil, senha)
      erros.current = 0
      onAberto(dek, estado as Estado)
    } catch (e) {
      if (e instanceof SenhaIncorreta) {
        erros.current += 1
        esperaAte.current = Date.now() + atrasoSenha(erros.current) * 1000
        setMsg('Senha incorreta.')
      } else {
        setMsg('Não foi possível abrir o perfil.')
      }
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Casca>
      <h1>Desbloquear</h1>
      <form onSubmit={abrir} className="formulario">
        <label htmlFor="senha-desbloqueio">Senha do perfil</label>
        <input id="senha-desbloqueio" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        {msg && <p role="alert" className="erro">{msg}</p>}
        <button className="primario" disabled={ocupado}>{ocupado ? 'Abrindo…' : 'Entrar'}</button>
      </form>
      <p>Esqueceu a senha? Não há recuperação por e-mail no celular. Se você tiver um backup cifrado, use "Importar backup" abaixo.</p>
      <button onClick={onImportar}>Importar backup (vai substituir o perfil deste celular)</button>
    </Casca>
  )
}

function Entrevista({ estado, persistir, voltar }: {
  estado: Estado
  persistir: (e: Estado) => Promise<void>
  voltar: () => void
}) {
  const [consentimento, setConsentimento] = useState(estado.consentimentoSensivel)
  const pergunta = proxima(estado.respostas)
  const [valor, setValor] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  if (!consentimento) {
    return (
      <Casca>
        <h1>Antes de começar</h1>
        <p>Algumas perguntas tratam de saúde (gastos com consultas e planos) e de dependentes, inclusive crianças. As respostas ficam só neste celular, cifradas. Você pode apagar tudo a qualquer momento em Privacidade e dados.</p>
        <button className="primario" onClick={async () => {
          await persistir({ ...estado, consentimentoSensivel: true })
          setConsentimento(true)
        }}>Entendi e concordo</button>
        <button onClick={voltar}>Voltar</button>
      </Casca>
    )
  }

  if (!pergunta) {
    return (
      <Casca>
        <h1>Entrevista concluída</h1>
        <p>Todas as perguntas aplicáveis foram respondidas. Veja os documentos a reunir na tela inicial.</p>
        <button className="primario" onClick={voltar}>Voltar ao início</button>
      </Casca>
    )
  }

  async function responder(ev: React.FormEvent) {
    ev.preventDefault()
    try {
      const v = converter(pergunta as Pergunta, valor)
      await persistir({ ...estado, respostas: { ...estado.respostas, [pergunta!.id]: v } })
      setValor('')
      setMsg(null)
    } catch {
      setMsg(pergunta!.tipo === 'numero' ? 'Digite um número, por exemplo 0 ou 1500.' : 'Resposta inválida.')
    }
  }

  return (
    <Casca>
      <p className="rotulo">Pergunta {Object.keys(estado.respostas).length + 1}</p>
      <h1>{pergunta.texto}</h1>
      <p className="porque"><strong>Por que importa:</strong> {pergunta.porque}</p>
      {pergunta.documento && <p className="porque"><strong>Documento:</strong> {pergunta.documento}</p>}
      <form onSubmit={responder} className="formulario">
        {pergunta.tipo === 'sim_nao' ? (
          <div className="botoes-resposta">
            <button type="button" onClick={() => persistir({ ...estado, respostas: { ...estado.respostas, [pergunta.id]: true } })}>Sim</button>
            <button type="button" onClick={() => persistir({ ...estado, respostas: { ...estado.respostas, [pergunta.id]: false } })}>Não</button>
          </div>
        ) : (
          <>
            <label htmlFor="resposta">{pergunta.tipo === 'numero' ? 'Digite um número' : 'Digite a resposta'}</label>
            <input id="resposta" inputMode={pergunta.tipo === 'numero' ? 'decimal' : 'text'} value={valor} onChange={(e) => setValor(e.target.value)} />
            <button className="primario">Salvar resposta</button>
          </>
        )}
        {msg && <p role="alert" className="erro">{msg}</p>}
      </form>
      <button className="link" onClick={voltar}>Voltar ao início</button>
    </Casca>
  )
}

function converter(p: Pergunta, texto: string): boolean | number | string {
  if (p.tipo === 'numero') return validar(p.id, Number(texto.replace(',', '.')))
  return validar(p.id, texto.trim())
}

function Backup({ estado, voltar, sucesso }: {
  estado: Estado
  voltar: () => void
  sucesso: (msg: string) => void
}) {
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  async function gerar(ev: React.FormEvent) {
    ev.preventDefault()
    if (senha.length < MIN_SENHA) return setMsg(`A senha do backup precisa ter pelo menos ${MIN_SENHA} caracteres.`)
    if (senha !== confirma) return setMsg('As senhas não conferem.')
    const texto = await exportarBackup(estado, senha)
    baixar(`irfacil-backup-${new Date().toISOString().slice(0, 10)}.irfbk`, texto, 'application/json')
    sucesso('Backup cifrado salvo. Guarde a senha do backup em outro lugar que não seja este celular.')
  }

  return (
    <Casca>
      <h1>Backup cifrado</h1>
      <p>O arquivo é cifrado com uma senha própria do backup. Ele não contém a senha do celular. Sem a senha do backup, o arquivo não abre.</p>
      <form onSubmit={gerar} className="formulario">
        <label htmlFor="senha-backup">Senha do backup (mínimo {MIN_SENHA})</label>
        <input id="senha-backup" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <label htmlFor="confirma-backup">Repita a senha do backup</label>
        <input id="confirma-backup" type="password" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} />
        {msg && <p role="alert" className="erro">{msg}</p>}
        <button className="primario">Salvar backup</button>
      </form>
      <button className="link" onClick={voltar}>Voltar</button>
    </Casca>
  )
}

function ImportarBackup() {
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [senhaBackup, setSenhaBackup] = useState('')
  const [senhaNova, setSenhaNova] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  async function importar(ev: React.FormEvent) {
    ev.preventDefault()
    if (!arquivo) return setMsg('Escolha o arquivo .irfbk.')
    if (confirmacao !== 'SUBSTITUIR') return setMsg('Digite SUBSTITUIR para confirmar.')
    if (senhaNova.length < MIN_SENHA) return setMsg(`A nova senha do celular precisa ter pelo menos ${MIN_SENHA} caracteres.`)
    try {
      const texto = await arquivo.text()
      const estado = await importarBackup(texto, senhaBackup)
      const { perfil } = await criarPerfil(senhaNova, estado)
      gravarPerfil(perfil)
      window.location.reload()
    } catch (e) {
      setMsg(e instanceof SenhaIncorreta ? 'Senha do backup incorreta.' : 'Não foi possível ler este backup.')
    }
  }

  return (
    <form onSubmit={importar} className="formulario bloco-importar">
      <h2>Importar backup</h2>
      <p>Isto substitui o perfil deste celular pelo conteúdo do backup.</p>
      <input type="file" accept=".irfbk,application/json" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} aria-label="Arquivo de backup" />
      <label htmlFor="senha-do-backup">Senha do backup</label>
      <input id="senha-do-backup" type="password" value={senhaBackup} onChange={(e) => setSenhaBackup(e.target.value)} />
      <label htmlFor="senha-nova">Nova senha deste celular (mínimo {MIN_SENHA})</label>
      <input id="senha-nova" type="password" autoComplete="new-password" value={senhaNova} onChange={(e) => setSenhaNova(e.target.value)} />
      <label htmlFor="confirmacao-importar">Digite SUBSTITUIR</label>
      <input id="confirmacao-importar" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
      {msg && <p role="alert" className="erro">{msg}</p>}
      <button className="primario">Importar e substituir</button>
    </form>
  )
}

function Configuracoes({ estado, voltar, apagado }: {
  estado: Estado
  voltar: () => void
  apagado: () => void
}) {
  const [confirmacao, setConfirmacao] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  return (
    <Casca>
      <h1>Privacidade e dados</h1>
      <section className="cartao">
        <h2>Exportar meus dados (sem cifra)</h2>
        <p>Gera um arquivo JSON legível com suas respostas. Ele não é cifrado: guarde-o com cuidado e não envie a ninguém.</p>
        <button onClick={() => baixar('meus-dados-irfacil.json', JSON.stringify(estado, null, 2), 'application/json')}>Exportar JSON</button>
      </section>
      <section className="cartao">
        <h2>Apagar tudo neste celular</h2>
        <p>Remove o perfil e as respostas deste celular. Não há como desfazer. Se não tiver backup, os dados se perdem.</p>
        <label htmlFor="confirmar-apagar">Digite APAGAR para confirmar</label>
        <input id="confirmar-apagar" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
        {msg && <p role="alert" className="erro">{msg}</p>}
        <button className="perigo" onClick={() => {
          if (confirmacao !== 'APAGAR') return setMsg('Digite APAGAR exatamente.')
          apagado()
        }}>Apagar tudo</button>
      </section>
      <p>Termos e Política: versão {VERSAO_TEXTOS}. Consentimento para dados sensíveis: {estado.consentimentoSensivel ? 'concedido' : 'não concedido'}.</p>
      <button className="link" onClick={voltar}>Voltar</button>
    </Casca>
  )
}
