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

const scannerPolicy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; worker-src 'self'; form-action 'none'"

export default defineConfig(({ mode }) => {
  const standaloneScanner = mode === 'scanner-prototype'
  const demoScanner = mode === 'scanner-demo'

  return {
    plugins: [react(), (standaloneScanner || demoScanner) && {
      name: 'scanner-prototype-assets',
      generateBundle() {
        for (const [name, path] of Object.entries(ocrFiles)) {
          const source = readFileSync(new URL(`./node_modules/${path}`, import.meta.url))
          this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source })
        }
        if (demoScanner) {
          this.emitFile({
            type: 'asset',
            fileName: '_headers',
            source: [
              '/scanner-prototype',
              `  Content-Security-Policy: ${scannerPolicy}`,
              '  X-Robots-Tag: noindex',
              '/ocr/*',
              `  Content-Security-Policy: ${scannerPolicy}`,
              '',
            ].join('\n'),
          })
        }
      },
    }],
    ...(standaloneScanner && {
      publicDir: false,
      build: { outDir: '.vite/scanner-prototype', rollupOptions: { input: 'scanner-prototype.html' } },
      preview: { headers: { 'Content-Security-Policy': scannerPolicy } },
    }),
    ...(demoScanner && {
      build: {
        outDir: '.vite/scanner-demo',
        rollupOptions: { input: ['index.html', 'scanner-prototype.html'] },
      },
    }),
    test: { include: ['src/**/*.test.{ts,tsx}'] },
  }
})
