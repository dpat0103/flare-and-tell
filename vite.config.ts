import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const ocrFiles = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js': 'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'eng.traineddata.gz': '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
  'tesseract-LICENSE.md': 'tesseract.js/LICENSE.md',
  'worker.min.js.LICENSE.txt': 'tesseract.js/dist/worker.min.js.LICENSE.txt',
  'tesseract-core-LICENSE': 'tesseract.js-core/LICENSE',
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === 'scanner-prototype' && {
    name: 'scanner-prototype-assets',
    generateBundle() {
      for (const [name, path] of Object.entries(ocrFiles)) {
        const source = readFileSync(new URL(`./node_modules/${path}`, import.meta.url))
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source })
      }
    },
  }],
  ...(mode === 'scanner-prototype' && {
    publicDir: false,
    build: { outDir: '.vite/scanner-prototype', rollupOptions: { input: 'scanner-prototype.html' } },
    preview: { headers: {
      'Content-Security-Policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; worker-src 'self'; form-action 'none'",
    } },
  }),
  test: { include: ['src/**/*.test.{ts,tsx}'] },
}))
