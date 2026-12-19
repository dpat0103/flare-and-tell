import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Files in public/ that are copied as-is but must not be cached by the worker.
// The label reader's license notices (about 340 KB) are only needed by someone reading
// them, not offline, so they stay out of every visitor's offline cache.
const notCached = new Set(['_headers', 'sw.js', 'licenses/onnxruntime-web.txt', 'licenses/onnxruntime-web-third-party-notices.txt', 'licenses/paddleocr-models.txt'])

function publicFiles(directory: string, root = directory): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return publicFiles(path, root)
    const name = relative(root, path).replaceAll('\\', '/')
    return notCached.has(name) ? [] : ['/' + name]
  })
}

// Writes dist/sw.js with the exact list of files this build produced. The version hashes
// that list, the page and the contents of the public/ files (whose names carry no content
// hash), so any change to what is served installs a fresh cache.
function offlineCache(): Plugin {
  return {
    name: 'flare-and-tell-offline-cache',
    apply: 'build',
    writeBundle(options, bundle) {
      const outDir = options.dir ?? 'dist'
      // The label reader's model and runtime files (about 21 MB, about 10 MB to download compressed) download only when someone
      // scans, so they stay out of the cache every visitor fills (ADR 0003).
      const built = Object.keys(bundle).filter(name => name !== 'index.html' && !/\.(map|onnx|wasm)$/.test(name)).map(name => '/' + name)
      const files = ['/', ...publicFiles('public'), ...built].sort()
      const hash = createHash('sha256').update(files.join('\n'))
      hash.update(readFileSync(join(outDir, 'index.html')))
      for (const file of publicFiles('public')) hash.update(readFileSync(join('public', file)))
      const version = hash.digest('hex').slice(0, 12)
      const worker = readFileSync('src/offline/serviceWorker.js', 'utf8')
        .replace('const { version, files } = PRECACHE', 'const { version, files } = ' + JSON.stringify({ version, files }))
      writeFileSync(join(outDir, 'sw.js'), worker)
    },
  }
}

export default defineConfig({
  plugins: [react(), offlineCache()],
  // ONNX Runtime's module build loads its WebAssembly relative to import.meta.url, which
  // only module workers provide.
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
