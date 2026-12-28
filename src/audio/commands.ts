/** Povely hlasem. Pokusná funkce: hra se bez nich vždycky obejde a ťukání funguje pořád. */
import type { Phase } from '../game/runner'
import type { Lang } from '../texts'
import { needsTap, setAudioSession } from './voice'

export type Command = 'next' | 'repeat' | 'pause' | 'resume' | 'fell'

const WORDS: Record<Lang, [Command, RegExp][]> = {
  cs: [
    ['fell', /\bspad/],
    ['resume', /\bpokracuj/],
    ['repeat', /\bzopakuj|\bopakuj|\bznovu\b/],
    ['pause', /\bpauz/],
    ['next', /\bdalsi/],
  ],
  en: [
    ['fell', /\bfell\b|\bfall/],
    ['resume', /\bcontinue|\bresume/],
    ['repeat', /\brepeat|\bagain\b/],
    ['pause', /\bpause/],
    ['next', /\bnext\b/],
  ],
}

export function matchCommand(text: string, lang: Lang): Command | null {
  const plain = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return WORDS[lang].find(([, pattern]) => pattern.test(plain))?.[0] ?? null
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

interface ListenOptions {
  limitMs?: number
  signal?: AbortSignal
  onStart?(): void
  /** Průběžný přepis, ještě než se pozná povel. */
  onText?(text: string): void
}

/** Jedno poslouchání s pevným limitem, protože Safari se umí zaseknout bez jakékoli události. */
export function listenOnce(lang: Lang, { limitMs = 6000, signal, onStart, onText }: ListenOptions = {}): Promise<Heard> {
  const Recognizer = recognitionClass()
  if (!Recognizer) return Promise.resolve({ text: '', problem: 'telefon to neumí' })
  return new Promise((resolve) => {
    const r = new Recognizer()
    r.lang = lang === 'cs' ? 'cs-CZ' : 'en-US'
    r.interimResults = true
    let text = ''
    let started = false
    let done = false
    const finish = (problem: string | null) => {
      if (done) return
      done = true
      clearTimeout(limit)
      signal?.removeEventListener('abort', cancel)
      r.onstart = r.onresult = r.onerror = r.onend = null
      try {
        r.abort()
      } catch {
        // Už skončil sám.
      }
      resolve({ text, problem: text ? null : problem })
    }
    const cancel = () => finish('zrušeno')
    signal?.addEventListener('abort', cancel)
    const limit = setTimeout(() => finish(started ? 'ticho' : 'nespustilo se'), limitMs)
    r.onstart = () => {
      started = true
      onStart?.()
    }
    r.onresult = (e) => {
      text = Array.from(e.results, (alternatives) => alternatives[0]!.transcript).join(' ')
      onText?.(text)
      if (matchCommand(text, lang)) finish(null)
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

/** Vyžádá si mikrofon předem, ať se telefon neptá uprostřed hry. */
export async function microphoneWorks(lang: Lang): Promise<boolean> {
  const started = new AbortController()
  let works = false
  setAudioSession('play-and-record')
  await listenOnce(lang, {
    limitMs: 30_000,
    signal: started.signal,
    onStart: () => {
      works = true
      started.abort()
    },
  })
  setAudioSession('playback')
  return works
}

/** Kdy telefon poslouchá a co smí udělat. Při hlášení mlčí mikrofon, jinak by reagoval na vlastní hlas. */
const ALLOWED: Partial<Record<Phase, Command[]>> = {
  countdown: ['next', 'repeat', 'pause', 'fell'],
  paused: ['resume', 'next', 'fell'],
  choosing: ['resume'],
}

export type Hearing = 'off' | 'on' | 'failed'

/** Po třech marných pokusech to vzdá, aby zaseknutý mikrofon nekazil hru. */
const MAX_FAILURES = 3

/** Jak poslouchání probíhalo v poslední hře. Ukazuje ho Kontrola telefonu. */
export let earsLog: string[] = []
const LOG_LENGTH = 30

export class Ears {
  private phase: Phase | null = null
  private listening: AbortController | null = null
  private failures = 0
  private failed = false

  constructor(
    private lang: Lang,
    private onCommand: (command: Command) => void,
    private onHearing: (hearing: Hearing) => void,
    private onText: (text: string) => void,
  ) {
    earsLog = []
  }

  /** Volá se při každé změně hry, ještě než začne mluvit hlas. */
  follow(phase: Phase, soundOk: boolean) {
    // Zvuk je důležitější než povely.
    if (!soundOk) this.fail()
    if (phase === this.phase) return
    this.phase = phase
    this.stop()
    const allowed = ALLOWED[phase]
    if (!allowed || this.failed) return
    if (needsTap()) return this.log(`${phase}: čeká na ťuknutí`)
    this.onText('')
    this.listening = new AbortController()
    void this.listen(phase, allowed, this.listening.signal)
  }

  /** Vrátí zvuk hlasu. Znovu poslouchat začne až s další fází hry. */
  stop() {
    if (!this.listening) return
    this.listening.abort()
    this.listening = null
    setAudioSession('playback')
    if (!this.failed) this.onHearing('off')
  }

  private log(line: string) {
    earsLog = [...earsLog, line].slice(-LOG_LENGTH)
  }

  private fail() {
    if (this.failed) return
    this.failed = true
    this.log('povely vypnuté do konce hry')
    this.stop()
    this.onHearing('failed')
  }

  private async listen(phase: Phase, allowed: Command[], signal: AbortSignal) {
    setAudioSession('play-and-record')
    while (!signal.aborted) {
      const since = Date.now()
      let started = 0
      const heard = await listenOnce(this.lang, {
        limitMs: 20_000,
        signal,
        onStart: () => {
          started = Date.now()
          this.onHearing('on')
        },
        onText: this.onText,
      })
      this.log(`${phase}: ${started ? `mikrofon za ${started - since} ms` : 'mikrofon se nespustil'}, ${heard.problem ?? `„${heard.text}“`} (${Date.now() - since} ms)`)
      if (started) this.failures = 0
      // Krátké poslouchání, které přerušila hra, se za selhání nepočítá.
      else if (!signal.aborted || Date.now() - since > 3000) this.failures++
      if (this.failures >= MAX_FAILURES || heard.problem === 'not-allowed' || heard.problem === 'service-not-allowed') return this.fail()
      if (signal.aborted) return
      const command = matchCommand(heard.text, this.lang)
      if (command && allowed.includes(command)) return this.onCommand(command)
      // Po selhání dá Safari víc času, než mikrofon uvolní.
      await new Promise((r) => setTimeout(r, started ? 250 : 700))
    }
  }
}
