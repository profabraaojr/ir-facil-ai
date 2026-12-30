export type Pergunta =
  | { fim: true }
  | { fim: false; id: string; texto: string; porque: string; documento: string | null; tipo: 'sim_nao' | 'numero' | 'texto' }
export type Status = { aviso: string; exercicio: number; respondidas: number; total: number; regras_pendentes: number }

const BASE = import.meta.env.VITE_IRFACIL_API ?? 'http://127.0.0.1:8765'
const token = () => localStorage.getItem('irfacil_token') ?? import.meta.env.VITE_IRFACIL_TOKEN ?? ''

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Token': token(), ...init.headers },
  })
  if (!r.ok) throw new Error(`Erro ${r.status}`)
  return r.json() as Promise<T>
}

export const api = {
  status: () => req<Status>('/status'),
  proxima: () => req<Pergunta>('/entrevista/proxima'),
  responder: (pergunta_id: string, valor: boolean | number | string) =>
    req('/entrevista/responder', { method: 'POST', body: JSON.stringify({ pergunta_id, valor }) }),
}
