/** Pokusné povely hlasem. Ve hře zatím nejsou, zkouší je jen obrazovka Kontrola telefonu. */
export type Command = 'next' | 'repeat' | 'pause' | 'resume' | 'fell'

const WORDS: [Command, RegExp][] = [
  ['fell', /\bspad/],
  ['resume', /\bpokracuj/],
  ['repeat', /\bzopakuj|\bopakuj|\bznovu\b/],
  ['pause', /\bpauz/],
  ['next', /\bdalsi/],
]

export function matchCommand(text: string): Command | null {
  const plain = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return WORDS.find(([, pattern]) => pattern.test(plain))?.[0] ?? null
}

interface Recognition {
  lang: string
  interimResults: boolean
  onstart: (() => void) | null
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
}

export function recognitionClass(): (new () => Recognition) | undefined {
  const w = window as unknown as Record<string, new () => Recognition>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export interface Heard {
  text: string
  /** Proč nic neslyšel: chyba z telefonu, nebo „ticho“, když se neozval vůbec. */
  problem: string | null
}

/** Jedno poslouchání s pevným limitem, protože Safari se umí zaseknout bez jakékoli události. */
export function listenOnce(limitMs = 6000): Promise<Heard> {
  const Recognizer = recognitionClass()
  if (!Recognizer) return Promise.resolve({ text: '', problem: 'telefon to neumí' })
  return new Promise((resolve) => {
    const r = new Recognizer()
    r.lang = 'cs-CZ'
    r.interimResults = true
    let text = ''
    let started = false
    let done = false
    const finish = (problem: string | null) => {
      if (done) return
      done = true
      clearTimeout(limit)
      r.onstart = r.onresult = r.onerror = r.onend = null
      try {
        r.abort()
      } catch {
        // Už skončil sám.
      }
      resolve({ text, problem: text ? null : problem })
    }
    const limit = setTimeout(() => finish(started ? 'ticho' : 'nespustilo se'), limitMs)
    r.onstart = () => (started = true)
    r.onresult = (e) => {
      text = Array.from(e.results, (alternatives) => alternatives[0]!.transcript).join(' ')
      if (matchCommand(text)) finish(null)
    }
    r.onerror = (e) => finish(e.error)
    r.onend = () => finish('ticho')
    try {
      r.start()
    } catch (e) {
      finish(String(e))
    }
  })
}
