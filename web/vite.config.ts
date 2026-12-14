import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// `npm run dev` forwards /api to a running server, as Caddy does in Docker (default: the Compose port).
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8080'

// The version release-please writes in package.json, shown on the settings page.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': { target: apiTarget, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, '') } },
  },
  // `npm run preview` serves the e2e tests: they answer every API call themselves, nothing is forwarded.
  preview: { proxy: {} },
})
