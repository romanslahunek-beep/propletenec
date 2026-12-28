import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'

// iPhone u appky z plochy přibližování v nastavení stránky ignoruje, proto i takhle.
for (const type of ['gesturestart', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(<App />)
