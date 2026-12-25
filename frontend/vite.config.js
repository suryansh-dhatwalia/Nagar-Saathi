import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Clean page addresses, matching the CloudFront function in deploy/cloudformation.yml:
// /privacy and /terms serve privacy.html and terms.html; the .html addresses redirect to them.
const PAGES = { '/privacy': '/privacy.html', '/privacy/': '/privacy.html', '/terms': '/terms.html', '/terms/': '/terms.html' }
const CLEAN = { '/privacy.html': '/privacy', '/terms.html': '/terms' }

function cleanUrls(req, res, next) {
  const [path, query = ''] = req.url.split('?')
  if (CLEAN[path]) {
    res.writeHead(301, { Location: CLEAN[path] })
    return res.end()
  }
  if (PAGES[path]) req.url = PAGES[path] + (query ? '?' + query : '')
  next()
}

const cleanUrlsPlugin = {
  name: 'clean-urls',
  // Block bodies: a returned value would be treated by Vite as an "after" hook.
  configureServer(server) {
    server.middlewares.use(cleanUrls)
  },
  configurePreviewServer(server) {
    server.middlewares.use(cleanUrls)
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cleanUrlsPlugin],
  // In development the API server runs on :4000 (cd backend && npm run dev).
  // In production CloudFront sends /api/* to the API server, so the website calls /api on its own domain.
  server: {
    proxy: { '/api': 'http://localhost:4000' },
  },
  preview: {
    proxy: { '/api': 'http://localhost:4000' },
  },
})
