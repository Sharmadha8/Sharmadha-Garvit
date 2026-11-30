import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Ask EcoScope: forward /api/* to the small Node server (npm run server).
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        // If that server isn't running, say "no AI" instead of failing,
        // so the browser quietly switches to Data Q&A mode.
        configure(proxy) {
          proxy.on('error', (error, request, response) => {
            const offline = request.url.startsWith('/api/ask/status')
            response.writeHead(offline ? 200 : 503, { 'Content-Type': 'application/json' })
            response.end(JSON.stringify(offline ? { ai: false } : { error: 'server offline' }))
          })
        },
      },
    },
  },
})
