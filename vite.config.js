import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/downloads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react':   ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion':  ['framer-motion'],
          'vendor-icons':   ['lucide-react'],
          'vendor-xlsx':    ['xlsx'],
          'vendor-pdf':     ['pdf-lib', '@pdf-lib/fontkit'],
          'vendor-mammoth': ['mammoth'],
        },
      },
    },
  },
})