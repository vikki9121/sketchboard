import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { type Plugin } from 'vite'
import { offline } from './build/offline.ts'
import { defineConfig } from 'vitest/config'

/** Static hosts have no SPA routing, so /design needs a file of its own. */
function designRoute(): Plugin {
  let outDir = 'dist'
  return {
    name: 'design-route',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      mkdirSync(resolve(outDir, 'design'), { recursive: true })
      copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, 'design/index.html'))
    },
  }
}

// GitHub Pages serves a project site from /<repo>/; Netlify serves from /.
const base = `${(process.env.BASE_PATH ?? '').replace(/\/+$/, '')}/`

export default defineConfig({
  base,
  plugins: [react(), designRoute(), offline()],
  test: { include: ['tests/**/*.test.ts'] },
})
