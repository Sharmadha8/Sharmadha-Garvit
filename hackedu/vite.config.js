import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // The 3D globe chunk (three.js) is ~2 MB on its own and loads lazily, only where the globe
    // is shown; the warning about it is expected.
    chunkSizeWarningLimit: 2100,
  },
  server: {
    // Action plans: forward /api/* to the small Node server (npm run server).
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        // If that server isn't running, answer 503 so the page falls back to the rule-based plan.
        configure(proxy) {
          proxy.on('error', (error, request, response) => {
            response.writeHead(503, { 'Content-Type': 'application/json' })
            response.end(JSON.stringify({ error: 'server offline' }))
          })
        },
      },
    },
  },
})
