export type Pergunta =
  | { fim: true }
  | { fim: false; id: string; texto: string; porque: string; documento: string | null; tipo: 'sim_nao' | 'numero' | 'texto' }
export type Status = { aviso: string; exercicio: number; respondidas: number; total: number; regras_pendentes: number }
export type Proposta = {
  arquivo: string; sha256: string; tipo: string; titular_cpf_mascarado: string | null
  ano_calendario: number | null; valores: number[]; fonte_cnpj: string | null
  confianca: number; alertas: string[]; confirmado: boolean
}
export type Documento = { sha256: string; arquivo: string; dados: Proposta; confirmado: boolean }
export type Guia = { titulo: string; texto: string; links: { id: string; titulo: string; url: string }[] }
export type Orientacao = { destaque?: { x: number; y: number; w: number; h: number } | null; ficha: string | null; mensagem: string; proximo_passo: string; erros_na_tela: string[]; bloqueada: boolean; fonte: string }
export type Apontamento = {
  nivel: 'VERDE' | 'AMARELO' | 'VERMELHO'; problema: string; motivo: string
  documento: string | null; campo: string | null; orientacao: string; fonte_oficial: string | null
}

export type MensagemChat = { papel: 'usuario' | 'assistente'; texto: string }
export type RespostaChat = { resposta: string; fontes: string[]; usou_ia: boolean; sugestoes: string[]; aviso?: string }
export type Consentimentos = { termos: boolean; dados_sensiveis: boolean; versao: string }
export type InfoPerfil = { existe: boolean; desbloqueado: boolean; recuperacao?: boolean; email_recuperacao?: string | null }
export type Smtp = { servidor: string; porta: number; usuario: string; senha: string }
export type ResultadoRecuperacao = { chave: string; enviado: boolean; erro: string | null; smtp_configurado: boolean; email: string }

const BASE = import.meta.env.VITE_IRFACIL_API ?? 'http://127.0.0.1:8765'
let tokenCache: string | null = null

async function token(): Promise<string> {
  if (tokenCache) return tokenCache
  if ('__TAURI_INTERNALS__' in window) {
    const { invoke } = await import('@tauri-apps/api/core')
    tokenCache = await invoke<string>('obter_token')
  } else {
    tokenCache = import.meta.env.VITE_IRFACIL_TOKEN ?? localStorage.getItem('irfacil_token') ?? ''
  }
  return tokenCache ?? ''
}

export class ErroApi extends Error {
  status: number
  constructor(status: number) { super(`Erro ${status}`); this.status = status }
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Token': await token(), ...init.headers },
  })
  if (!r.ok) throw new ErroApi(r.status)
  return r.json() as Promise<T>
}
const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) }) satisfies RequestInit

export const api = {
  perfil: () => req<InfoPerfil>('/perfil'),
  configurarRecuperacao: (email: string, smtp?: Smtp) => req<ResultadoRecuperacao>('/recuperacao/configurar', post({ email, smtp })),
  recuperar: (chave: string, nova_senha: string) =>
    req<{ ok: boolean; chave: string; enviado: boolean; erro: string | null }>('/perfil/recuperar', post({ chave, nova_senha })),
  desbloquear: (senha: string) => req('/perfil/desbloquear', post({ senha })),
  status: () => req<Status>('/status'),
  proxima: () => req<Pergunta>('/entrevista/proxima'),
  responder: (pergunta_id: string, valor: boolean | number | string) =>
    req('/entrevista/responder', post({ pergunta_id, valor })),
  pastas: () => req<{ pastas: string[] }>('/pastas'),
  autorizarPasta: (caminho: string) => req('/pastas', post({ caminho })),
  arquivos: () => req<{ arquivos: string[] }>('/pastas/arquivos'),
  analisar: (caminho: string) => req<{ duplicado: boolean; proposta: Proposta }>('/documentos/analisar', post({ caminho })),
  documentos: () => req<Documento[]>('/documentos'),
  confirmar: (sha256: string) => req('/documentos/confirmar', post({ sha256 })),
  auditoria: () => req<{ aviso: string; apontamentos: Apontamento[] }>('/auditoria'),
  guias: () => req<Record<string, Guia>>('/guias'),
  assistente: (texto: string) => req<{ resposta: string; fontes: string[]; usou_ia: boolean }>('/assistente', post({ texto })),
  tutorAutorizar: () => req('/tutor/autorizar', { method: 'POST' }),
  tutorRevogar: () => req('/tutor/revogar', { method: 'POST' }),
  tutorOrientar: () => req<Orientacao>('/tutor/orientar', { method: 'POST' }),
  tutorOrientarImagem: (imagem_base64: string) => req<Orientacao>('/tutor/orientar-imagem', post({ imagem_base64 })),
  chat: (mensagens: MensagemChat[]) => req<RespostaChat>('/chat', post({ mensagens })),
  consentimento: () => req<Consentimentos>('/consentimento'),
  consentir: (tipo: 'termos' | 'dados_sensiveis') => req<Consentimentos>('/consentimento', post({ tipo })),
  juridico: () => req<{ versao: string; privacidade: string; termos: string }>('/juridico'),
  exportar: () => req<Record<string, unknown>>('/exportar'),
  tutorHistorico: () => req<Orientacao[]>('/tutor/historico'),
  redefinir: (confirmacao: string) => req<{ ok: boolean }>('/perfil/redefinir', post({ confirmacao })),
  excluir: () => req('/declaracao', { method: 'DELETE' }),
}
