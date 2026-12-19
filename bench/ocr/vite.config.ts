import { createReadStream, existsSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { defineConfig } from 'vite'

// The app's production policy plus 'wasm-unsafe-eval', which every engine needs to compile
// WebAssembly. The official PaddleOCR.js SDK also needs 'unsafe-eval' because the
// OpenCV.js build inside it generates functions from strings; the app's policy cannot
// allow that, so it is granted here only to measure the SDK's accuracy.
const policy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"

// Engine runtimes are served from node_modules so they come from this origin, as they
// would in the app, without copying them into the repository.
function engineFile(url: string) {
  const name = basename(url.split('?')[0])
  if (url.startsWith('/tesseract/')) {
    if (name === 'worker.min.js') return 'node_modules/tesseract.js/dist/worker.min.js'
    if (name === 'eng.traineddata.gz') return 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'
    return `node_modules/tesseract.js-core/${name}`
  }
  if (url.startsWith('/ort/')) return `node_modules/onnxruntime-web/dist/${name}`
}

const types: Record<string, string> = { '.wasm': 'application/wasm', '.js': 'text/javascript', '.mjs': 'text/javascript', '.gz': 'application/octet-stream' }

export default defineConfig({
  // The comparison imports the app's own scanner modules from ../../src.
  server: { fs: { allow: ['../..'] }, headers: { 'Content-Security-Policy': policy, 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } },
  plugins: [{
    name: 'engine-files',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const file = engineFile(request.url ?? '')
        if (!file || !existsSync(file)) return next()
        response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
        // A cross-origin isolated page only runs workers that opt in to the same isolation.
        response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
        response.setHeader('Content-Security-Policy', policy)
        createReadStream(file).pipe(response)
      })
    },
  }],
})
