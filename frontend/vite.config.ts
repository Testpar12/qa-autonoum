import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',   // Expose to local network
    port: 80,
    allowedHosts: true, // Allow external proxy domains like shopify.zooq.app
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
      '/artifacts': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: true,
      },
    },
  },
})
