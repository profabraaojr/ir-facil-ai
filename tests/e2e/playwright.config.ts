import { defineConfig } from '@playwright/test'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const raiz = resolve(__dirname, '../..')

const db = join(tmpdir(), `irfacil-e2e-${Date.now()}.db`)
export default defineConfig({
  testDir: '.', timeout: 60_000, workers: 1,
  use: { baseURL: 'http://localhost:5173' },
  webServer: [
    { command: `"${join(raiz, '.venv', 'Scripts', 'python.exe')}" -m app.backend.serve`, cwd: raiz, port: 8765,
      env: { IRFACIL_TOKEN: 'e2e-token', IRFACIL_DB: db }, reuseExistingServer: false },
    { command: 'npm run dev', cwd: join(raiz, 'app', 'frontend'), port: 5173,
      env: { VITE_IRFACIL_TOKEN: 'e2e-token' }, reuseExistingServer: false },
  ],
})
