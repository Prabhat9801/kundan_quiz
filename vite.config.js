import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(String(Date.now())),
  },
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['sql.js'],
  },
})
