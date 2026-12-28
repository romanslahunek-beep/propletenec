import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startUpdates } from './offline'
import './style.css'

// iPhone u appky z plochy přibližování v nastavení stránky ignoruje, proto i takhle.
for (const type of ['gesturestart', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}
// Odkaz s hráči, když už je stránka otevřená.
addEventListener('hashchange', () => location.hash.startsWith('#p=') && location.reload())
void startUpdates()
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(<App />)
