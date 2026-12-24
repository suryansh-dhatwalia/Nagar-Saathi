import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // In development the API server runs on :4000 (cd backend && npm run dev).
  // In production CloudFront sends /api/* to the API server, so the website calls /api on its own domain.
  server: {
    proxy: { '/api': 'http://localhost:4000' },
  },
  preview: {
    proxy: { '/api': 'http://localhost:4000' },
  },
})
