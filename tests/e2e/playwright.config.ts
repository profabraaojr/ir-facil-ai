import { defineConfig } from '@playwright/test'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const raiz = resolve(__dirname, '../..')

const porta = process.env.IRFACIL_PORT ?? '8765'
const db = join(tmpdir(), `irfacil-e2e-${Date.now()}.db`)
export default defineConfig({
  testDir: '.', timeout: 60_000, workers: 1,
  use: { baseURL: 'http://localhost:5173' },
  webServer: [
    { command: `"${join(raiz, '.venv', 'Scripts', 'python.exe')}" -m app.backend.serve`, cwd: raiz, port: Number(porta),
      env: { IRFACIL_TOKEN: 'e2e-token', IRFACIL_DB: db, IRFACIL_PORT: porta }, reuseExistingServer: false },
    { command: 'npm run dev', cwd: join(raiz, 'app', 'frontend'), port: 5173,
      env: { VITE_IRFACIL_TOKEN: 'e2e-token', VITE_IRFACIL_API: `http://127.0.0.1:${porta}` }, reuseExistingServer: false },
  ],
})
