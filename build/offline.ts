import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

/** Writes dist/sw.js with the list of everything that was built. */
export function offline(): Plugin {
  let outDir = 'dist'
  let base = '/'
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
      base = config.base
    },
    // After the other plugins have added their files
    closeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const files = (readdirSync(outDir, { recursive: true }) as string[])
          .filter((name) => name !== 'sw.js' && statSync(join(outDir, name)).isFile())
          .sort()
        const hash = createHash('sha256')
        for (const name of files) hash.update(name).update(readFileSync(join(outDir, name)))
        const urls = files.map((name) => relative(outDir, join(outDir, name)).split(sep).join('/'))
        const worker = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
          .replace('__BASE__', base)
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(urls))
        writeFileSync(join(outDir, 'sw.js'), worker)
      },
    },
  }
}
