import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { AUDIO_CACHE } from './src/audioCache'

const build = new Date().toISOString().slice(0, 16).replace('T', ' ')

/** Vše kromě nahrávek hlasu, které si appka stahuje podle zvoleného hlasu. */
const PUBLIC_FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './media/silence.mp3', './media/awake.mp4']

const serviceWorker = (): Plugin => ({
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const assets = Object.keys(bundle).filter((f) => !f.endsWith('.html')).map((f) => `./${f}`)
    this.emitFile({
      type: 'asset',
      fileName: 'sw.js',
      source: readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', () => build)
        .replace('__FILES__', () => JSON.stringify([...PUBLIC_FILES, ...assets]))
        .replace('__AUDIO__', () => AUDIO_CACHE),
    })
  },
})

export default defineConfig({
  // Relativní cesty, aby appka fungovala i v podsložce na GitHub Pages.
  base: './',
  plugins: [react(), serviceWorker()],
  define: { __BUILD__: JSON.stringify(build) },
})
