// Guarda só o perfil cifrado no aparelho (localStorage). A senha e a chave nunca são gravadas.
import type { Perfil } from './crypto'

const CHAVE = 'irfacil.perfil.v1'

export function lerPerfilGuardado(): Perfil | null {
  try {
    const bruto = localStorage.getItem(CHAVE)
    return bruto ? (JSON.parse(bruto) as Perfil) : null
  } catch {
    return null
  }
}

export function gravarPerfil(perfil: Perfil): void {
  localStorage.setItem(CHAVE, JSON.stringify(perfil))
}

export function apagarPerfil(): void {
  localStorage.removeItem(CHAVE)
}
