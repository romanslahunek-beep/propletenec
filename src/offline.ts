/** Provoz bez internetu a samoaktualizace. Uložených hráčů a nastavení se nedotýká. */
import { audioUrl, CLIPS, extraClips } from './audio/clips'
import names from './audio/names.json'
import type { VoiceId } from './audio/voices'
import { AUDIO_CACHE } from './audioCache'
import { SPECIALS } from './game/engine'
import type { Lang } from './texts'

let registration: ServiceWorkerRegistration | undefined
let idle = false
/** Nová verze už převzala soubory, stránka ale běží ještě ze staré. */
let stale = false

const typing = () => document.activeElement instanceof HTMLInputElement && document.activeElement.type !== 'range'

function settle() {
  if (!idle || typing()) return
  if (stale) location.reload()
  else registration?.waiting?.postMessage('activate')
}

/** Aktualizuje se jen na úvodní obrazovce, nikdy během hry nebo psaní. */
export function setIdle(value: boolean) {
  idle = value
  settle()
}

export async function startUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  let controlled = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Poprvé jen začíná platit offline režim, načítat znovu není co.
    if (controlled) stale = true
    controlled = true
    settle()
  })
  // Appka z plochy zůstává dlouho v paměti, proto se na novou verzi ptá při každém návratu.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    settle()
    registration?.update().catch(() => {})
  })
  try {
    registration = await navigator.serviceWorker.register('./sw.js')
  } catch {
    return
  }
  settle()
  registration.addEventListener('updatefound', () => {
    const worker = registration!.installing
    worker?.addEventListener('statechange', () => worker.state === 'installed' && settle())
  })
}

/** Kolik nahrávek zvoleného hlasu už je v telefonu. Null, když to telefon neumí. */
export let offlineProgress: { done: number; total: number } | null = null
let latest = 0

/** Stáhne na pozadí celý hlas, aby bez internetu fungovala i nová jména a právě zapnuté funkce. */
export async function storeVoice(lang: Lang, voice: VoiceId) {
  if (!import.meta.env.PROD || !('caches' in window)) return
  const run = ++latest
  const ids = [...CLIPS, ...extraClips(names, [...SPECIALS], true)]
  const urls = ids.map((id) => new URL(audioUrl(lang, voice, id), location.href).href)
  try {
    const cache = await caches.open(AUDIO_CACHE)
    const stored = new Set((await cache.keys()).map((r) => r.url))
    const missing = urls.filter((u) => !stored.has(u))
    const progress = { done: urls.length - missing.length, total: urls.length }
    offlineProgress = progress
    const next = async () => {
      for (let url = missing.pop(); url && run === latest; url = missing.pop()) {
        const response = await fetch(url)
        if (!response.ok) throw new Error(String(response.status))
        await cache.put(url, response)
        progress.done++
      }
    }
    await Promise.all(Array.from({ length: 4 }, next))
  } catch {
    // Bez internetu nebo místa: zbytek dostáhne při příštím otevření.
  }
}
