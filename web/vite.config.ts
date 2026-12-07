import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-expect-error plain-JS dev plugin (no types): lets the 3D sticker editor save its layout
import editorSave from './editor-save-plugin.js'

export default defineConfig({
  // relative asset paths: dist/ works from any folder or subdirectory
  base: './',
  plugins: [react(), editorSave()],
  server: { host: true, port: 5173 },
  // guide.html = the how-it-works page (sticker-editor.html stays dev-only)
  build: { rollupOptions: { input: { main: 'index.html', guide: 'guide.html' } } },
})
