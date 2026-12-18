import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Files in public/ that are copied as-is but must not be cached by the worker.
const notCached = new Set(['_headers', 'sw.js'])

function publicFiles(directory: string, root = directory): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return publicFiles(path, root)
    const name = relative(root, path).replaceAll('\\', '/')
    return notCached.has(name) ? [] : ['/' + name]
  })
}

// Writes dist/sw.js with the exact list of files this build produced. The version is a
// hash of that list and the page, so any change to the build installs a fresh cache.
function offlineCache(): Plugin {
  return {
    name: 'flare-and-tell-offline-cache',
    apply: 'build',
    writeBundle(options, bundle) {
      const outDir = options.dir ?? 'dist'
      const built = Object.keys(bundle).filter(name => name !== 'index.html' && !name.endsWith('.map')).map(name => '/' + name)
      const files = ['/', ...publicFiles('public'), ...built].sort()
      const page = readFileSync(join(outDir, 'index.html'), 'utf8')
      const version = createHash('sha256').update(files.join('\n') + page).digest('hex').slice(0, 12)
      const worker = readFileSync('src/offline/serviceWorker.js', 'utf8')
        .replace('const { version, files } = PRECACHE', 'const { version, files } = ' + JSON.stringify({ version, files }))
      writeFileSync(join(outDir, 'sw.js'), worker)
    },
  }
}

export default defineConfig({
  plugins: [react(), offlineCache()],
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
