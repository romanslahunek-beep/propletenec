/**
 * Hlas appky. Tahy hrají z přibalených nahrávek, speechSynthesis říká jen jména.
 * Každé přehrání má časový limit a vrací, jestli opravdu proběhlo.
 */
import { COLORS, LIMBS, type Move } from '../game/engine'
import type { Announcer } from '../game/runner'
import type { Player } from '../storage'

const CLIPS = [
  ...LIMBS.flatMap((l) => COLORS.map((c) => `${l}-${c}`)),
  ...[1, 2, 3, 4, 5, 6].map((i) => `player-${i}`),
  'start',
  'out',
  'winner',
  'solo-end',
  'test',
  'listen',
]

interface Clip {
  buffer: AudioBuffer
  url: string
}

const clips = new Map<string, Clip>()
let context: AudioContext | null = null
let contextStale = false
let stopCurrent: (() => void) | null = null
let speechFailures = 0
/** Drží větu naživu, Safari ji jinak umí zahodit i s událostí onend. */
let utterance: SpeechSynthesisUtterance | null = null

const fallback = new Audio()
fallback.preload = 'auto'

type AudioSessionType = 'playback' | 'play-and-record'

/** „playback“ hraje i při zapnutém tichém režimu (iOS 17+). */
export function setAudioSession(type: AudioSessionType) {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session) session.type = type
}

export async function loadClips(): Promise<boolean> {
  const missing = CLIPS.filter((id) => !clips.has(id))
  if (missing.length === 0) return true
  const decoder = new OfflineAudioContext(1, 1, 44100)
  const results = await Promise.allSettled(
    missing.map(async (id) => {
      const response = await fetch(`./audio/cs/${id}.mp3`)
      if (!response.ok) throw new Error(`${id}: ${response.status}`)
      const data = await response.arrayBuffer()
      const url = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }))
      clips.set(id, { url, buffer: await decoder.decodeAudioData(data) })
    }),
  )
  return results.every((r) => r.status === 'fulfilled')
}

/** Odemkne zvuk. Musí se volat přímo z ťuknutí, jinak iPhone nic nepřehraje. */
export function unlock() {
  setAudioSession('playback')
  speechFailures = 0
  if (context?.state === 'running' && !contextStale) return
  void context?.close().catch(() => {})
  context = new AudioContext()
  contextStale = false
  void context.resume().catch(() => {})
  fallback.src = './media/silence.mp3'
  fallback.play().catch(() => {})
  if ('speechSynthesis' in window) {
    const silent = new SpeechSynthesisUtterance(' ')
    silent.volume = 0
    speechSynthesis.speak(silent)
  }
}

// Po hovoru, zamčení nebo přepnutí appky si při dalším ťuknutí vezmeme čerstvý zvukový výstup.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') contextStale = true
  else void context?.resume().catch(() => {})
})

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

async function playBuffer(clip: Clip): Promise<boolean> {
  const ctx = context
  if (!ctx) return false
  const run = generation
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), wait(800)])
  if (run !== generation) return true
  if ((ctx.state as string) !== 'running') return false
  const source = ctx.createBufferSource()
  source.buffer = clip.buffer
  source.connect(ctx.destination)
  const startedAt = ctx.currentTime
  const ended = new Promise<void>((r) => (source.onended = () => r()))
  const stopped = new Promise<'stopped'>((r) => (stopCurrent = () => r('stopped')))
  source.start()
  const result = await Promise.race([ended, stopped, wait(clip.buffer.duration * 1000 + 700)])
  source.onended = null
  source.stop()
  // Zaseknutý výstup pozná podle toho, že jeho hodiny nedoběhly na konec nahrávky.
  return result === 'stopped' || ctx.currentTime - startedAt >= clip.buffer.duration * 0.8
}

async function playElement(clip: Clip): Promise<boolean> {
  const ended = new Promise<boolean>((r) => (fallback.onended = () => r(true)))
  const stopped = new Promise<boolean>((r) => (stopCurrent = () => r(true)))
  fallback.src = clip.url
  const failed = fallback.play().then(
    () => wait(clip.buffer.duration * 1000 + 1500).then(() => false),
    () => false,
  )
  const ok = await Promise.race([ended, stopped, failed])
  fallback.pause()
  return ok
}

export async function playClip(id: string): Promise<boolean> {
  const clip = clips.get(id)
  if (!clip) return false
  const run = generation
  if (await playBuffer(clip).catch(() => false)) return true
  if (run !== generation) return true
  contextStale = true
  return playElement(clip)
}

/** Vrací false, když hlas telefonu do 1,5 s nezačne mluvit. */
function speak(text: string): Promise<boolean> {
  // Po dvou selháních už na něj hra nečeká, další ťuknutí dá hlasu novou šanci.
  if (!('speechSynthesis' in window) || speechFailures >= 2) return Promise.resolve(false)
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    utterance = u
    u.lang = 'cs-CZ'
    const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === 'cs-CZ')
    if (voice) u.voice = voice
    let started = false
    const finish = (ok: boolean, cancel = false) => {
      clearTimeout(startLimit)
      clearTimeout(endLimit)
      u.onstart = u.onend = u.onerror = null
      if (cancel) speechSynthesis.cancel()
      if (utterance === u) utterance = null
      resolve(ok)
    }
    const failed = () => {
      speechFailures++
      finish(false, true)
    }
    const startLimit = setTimeout(() => !started && failed(), 1500)
    const endLimit = setTimeout(() => finish(started, true), 5000)
    u.onstart = () => {
      started = true
      speechFailures = 0
    }
    u.onend = () => (started ? finish(true) : failed())
    u.onerror = failed
    stopCurrent = () => finish(true, true)
    speechSynthesis.speak(u)
  })
}

export const hasCzechSpeech = () =>
  'speechSynthesis' in window && speechSynthesis.getVoices().some((v) => /^cs/i.test(v.lang))

export const audioInfo = () => ({
  context: context?.state ?? 'nezapnuto',
  session: 'audioSession' in navigator,
  clips: `${clips.size}/${CLIPS.length}`,
})

let generation = 0

export function stopVoice() {
  generation++
  stopCurrent?.()
  stopCurrent = null
}

/** Přehraje kroky za sebou. Když mezitím přijde stop, zbytek vynechá. */
async function sequence(...steps: (() => Promise<boolean>)[]): Promise<boolean> {
  const run = ++generation
  let ok = true
  for (const step of steps) {
    ok = await step()
    if (run !== generation) return true
  }
  return ok
}

export function createAnnouncer(players: Player[]): Announcer {
  const index = (id: string) => players.findIndex((p) => p.id === id)
  const name = (id: string) => async () => {
    const run = generation
    if (await speak(players[index(id)]!.name)) return true
    return run !== generation || playClip(`player-${index(id) + 1}`)
  }
  const clip = (id: string) => () => playClip(id)
  return {
    start: () => sequence(clip('start')),
    turn: (id, move: Move) => sequence(name(id), clip(`${move.limb}-${move.color}`)),
    out: (id) => sequence(name(id), clip('out')),
    end: (id) => (id ? sequence(clip('winner'), name(id)) : sequence(clip('solo-end'))),
    stop: stopVoice,
  }
}

export const testSound = () => sequence(() => playClip('test'))
