const CAMINHOS: Record<string, string> = {
  comecar: 'M5 4.5v15l14-7.5-14-7.5z',
  continuar: 'M4 6h12M4 12h9M4 18h6m6.5-1.5 5-5-2-2-5 5-.5 2.5 2.5-.5z',
  documentos: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z',
  pendencias: 'M12 3 2.5 20h19L12 3zm0 6.5v5m0 3v.01',
  orientacoes: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zm0 13a3 3 0 0 1 3-3h11',
  config: 'M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3zm-3 9 2.2 2.2L15.5 10',
  tutor: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  cadeado: 'M6 11V8a6 6 0 0 1 12 0v3m-13 0h14v10H5V11zm7 4v3',
  duvidas: 'M4 5h16v11H9l-5 4V5zm5 4h6m-6 3h4',
  aviso: 'M12 3 2.5 20h19L12 3zm0 6.5v5m0 3v.01',
}

export function Icone({ nome, tam = 24 }: { nome: string; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={CAMINHOS[nome] ?? CAMINHOS.documentos} />
    </svg>
  )
}

/** Marca: folha de declaração com um visto dourado. */
export function Marca({ tam = 44 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="4" width="40" height="52" rx="8" fill="#ffffff" />
      <path d="M17 18h22M17 27h22M17 36h13" stroke="#0c6659" strokeWidth="4" strokeLinecap="round" />
      <circle cx="46" cy="44" r="14" fill="#d99a1c" />
      <path d="m39.5 44.5 4.5 4.5 8-9" stroke="#08493f" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}
