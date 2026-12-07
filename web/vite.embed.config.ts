import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Second build: the hero alone as one script for embedding (dist/embed/asher-hero.js).
export default defineConfig({
  base: './',
  plugins: [react()],
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    rollupOptions: {
      input: 'src/embed.tsx',
      output: {
        format: 'es',
        entryFileNames: 'embed/asher-hero.js',
        chunkFileNames: 'embed/[name]-[hash].js',
        assetFileNames: 'embed/[name]-[hash][extname]',
      },
    },
  },
})
