import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      '/moxfield-api': {
        target: 'https://api2.moxfield.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/moxfield-api/, ''),
        headers: {
          'User-Agent': 'MtgaTutor/1.2',
          'Accept': 'application/json',
        },
      },
    },
  },
})
