import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative assets + HashRouter work at /GelatoNutriente/ and on custom domains.
  base: './',
  // Optional parts of jsPDF that this app never calls: 378 kB less in the published files.
  resolve: { alias: Object.fromEntries(['html2canvas', 'dompurify', 'canvg'].map(name => [name, fileURLToPath(new URL('./src/app/not-included.ts', import.meta.url))])) },
  test: { environment: 'node', setupFiles: ['src/test-setup.ts'] },
})
