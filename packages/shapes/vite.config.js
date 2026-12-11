import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'demo',
  base: './',
  plugins: [react()],
  build: { outDir: '../dist-demo', emptyOutDir: true, target: 'es2022' },
  test: { root: '.', environment: 'jsdom', include: ['test/**/*.test.{js,jsx}'] },
})
