import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `vite build`             regular site in dist/, for any static host
// `vite build --mode file` one self-contained HTML file, opened by double-click
// `vite build --mode demo` one self-contained HTML file with sample data and no account
export default defineConfig(({ mode }) => {
  const single = mode === 'file' || mode === 'demo'
  return {
    base: './',
    plugins: [react(), ...(single ? [viteSingleFile()] : [])],
    build: { outDir: single ? `dist-${mode}` : 'dist', chunkSizeWarningLimit: 1200 },
  }
})
