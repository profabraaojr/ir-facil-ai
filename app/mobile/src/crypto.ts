// Cifragem do perfil no celular (Web Crypto). Mesmo desenho do desktop:
// a chave dos dados (DEK) é aleatória e fica guardada "envelopada" pela senha.
// Trocar a senha só refaz o envelope; os dados não são recifrados.

export const ITERACOES = 600_000
export const VERSAO_FORMATO = 1

export type Perfil = {
  versao: number
  iteracoes: number
  sal: string        // base64
  dekIv: string      // base64
  dekEnvelope: string // base64: DEK cifrada pela chave derivada da senha
  dadosIv: string
  dados: string      // base64: estado cifrado pela DEK
}

export class SenhaIncorreta extends Error {
  constructor() { super('senha incorreta') }
}

type Bytes = Uint8Array<ArrayBuffer>

const enc = new TextEncoder()
const dec = new TextDecoder()

export function paraBase64(bytes: Bytes): string {
  let texto = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(texto)
}

export function deBase64(texto: string): Bytes {
  const bin = atob(texto)
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function derivarChave(senha: string, sal: Bytes, iteracoes: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sal, iterations: iteracoes, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function cifrarBytes(chave: CryptoKey, iv: Bytes, bytes: Bytes): Promise<string> {
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, bytes)
  return paraBase64(new Uint8Array(ct))
}

async function decifrarBytes(chave: CryptoKey, iv: Bytes, texto: string): Promise<Bytes> {
  const ct = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, chave, deBase64(texto))
  return new Uint8Array(ct)
}

async function novaDek(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
}

/** Cria um perfil novo cifrado com a senha informada. Devolve o perfil e a chave dos dados. */
export async function criarPerfil(senha: string, estado: object): Promise<{ perfil: Perfil; dek: CryptoKey }> {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const kek = await derivarChave(senha, sal, ITERACOES)
  const dek = await novaDek()
  const dekBruta = new Uint8Array(await crypto.subtle.exportKey('raw', dek))
  const dekIv = crypto.getRandomValues(new Uint8Array(12))
  const dekEnvelope = await cifrarBytes(kek, dekIv, dekBruta)
  const perfil: Perfil = {
    versao: VERSAO_FORMATO, iteracoes: ITERACOES, sal: paraBase64(sal),
    dekIv: paraBase64(dekIv), dekEnvelope, dadosIv: '', dados: '',
  }
  const salvo = await salvarEstado(perfil, dek, estado)
  return { perfil: salvo, dek: await importarDek(dekBruta) }
}

async function importarDek(bruta: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', bruta, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

/** Abre o perfil com a senha. Senha errada lança SenhaIncorreta (o GCM recusa a chave). */
export async function abrirPerfil(perfil: Perfil, senha: string): Promise<{ dek: CryptoKey; estado: object }> {
  const kek = await derivarChave(senha, deBase64(perfil.sal), perfil.iteracoes)
  let dekBruta: Bytes
  try {
    dekBruta = await decifrarBytes(kek, deBase64(perfil.dekIv), perfil.dekEnvelope)
  } catch {
    throw new SenhaIncorreta()
  }
  const dek = await importarDek(dekBruta)
  const estado = await lerEstado(perfil, dek)
  return { dek, estado }
}

async function lerEstado(perfil: Perfil, dek: CryptoKey): Promise<object> {
  const bytes = await decifrarBytes(dek, deBase64(perfil.dadosIv), perfil.dados)
  return JSON.parse(dec.decode(bytes)) as object
}

/** Regrava o estado cifrado com a DEK (a cada resposta ou alteração). */
export async function salvarEstado(perfil: Perfil, dek: CryptoKey, estado: object): Promise<Perfil> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const dados = await cifrarBytes(dek, iv, enc.encode(JSON.stringify(estado)))
  return { ...perfil, dadosIv: paraBase64(iv), dados }
}

// --- Backup cifrado (arquivo .irfbk) -------------------------------------------------------
// Tem senha própria, escolhida na hora de exportar. Não depende da senha do celular.

export type Backup = { formato: 'irfacil-backup'; versao: number; iteracoes: number; sal: string; iv: string; dados: string }

export async function exportarBackup(estado: object, senhaBackup: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const chave = await derivarChave(senhaBackup, sal, ITERACOES)
  const backup: Backup = {
    formato: 'irfacil-backup', versao: VERSAO_FORMATO, iteracoes: ITERACOES,
    sal: paraBase64(sal), iv: paraBase64(iv),
    dados: await cifrarBytes(chave, iv, enc.encode(JSON.stringify(estado))),
  }
  return JSON.stringify(backup)
}

export async function importarBackup(texto: string, senhaBackup: string): Promise<object> {
  let backup: Backup
  try {
    backup = JSON.parse(texto) as Backup
  } catch {
    throw new Error('arquivo inválido')
  }
  if (backup.formato !== 'irfacil-backup' || backup.versao !== VERSAO_FORMATO) {
    throw new Error('arquivo inválido')
  }
  const chave = await derivarChave(senhaBackup, deBase64(backup.sal), backup.iteracoes)
  try {
    const bytes = await decifrarBytes(chave, deBase64(backup.iv), backup.dados)
    return JSON.parse(dec.decode(bytes)) as object
  } catch {
    throw new SenhaIncorreta()
  }
}
