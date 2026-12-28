import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relativní cesty, aby appka fungovala i v podsložce na GitHub Pages.
  base: './',
  plugins: [react()],
  define: {
    __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')),
  },
})
