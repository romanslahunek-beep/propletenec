/**
 * Hlas appky. Jména i tahy hrají z přibalených nahrávek jednoho zvoleného hlasu.
 * Každé přehrání má časový limit a vrací, jestli opravdu proběhlo.
 */
import { pickFresh, type Turn } from '../game/engine'
import type { Announcer } from '../game/runner'
import tasks from '../game/tasks.json'
import type { Player, SavedData } from '../storage'
import { CLIPS, extraClips } from './clips'
import { nameSlug } from './names'
import quips from './quips.json'
import type { VoiceId } from './voices'

interface Clip {
  buffer: AudioBuffer
  url: string
}

const clips = new Map<string, Clip>()
let context: AudioContext | null = null
let contextStale = false
let stopCurrent: (() => void) | null = null
let voice: VoiceId | null = null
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

/** Načte nahrávky, které nastavení potřebuje. Vrací false, když se něco nestáhlo. */
export async function loadClips(data: SavedData): Promise<boolean> {
  const wanted = data.voice
  if (voice !== wanted) {
    clips.forEach((c) => URL.revokeObjectURL(c.url))
    clips.clear()
    voice = wanted
  }
  const missing = [...CLIPS, ...extraClips(data.players.map((p) => p.name), data.specials, data.quips)].filter((id) => !clips.has(id))
  if (missing.length === 0) return true
  const decoder = new OfflineAudioContext(1, 1, 44100)
  const results = await Promise.allSettled(
    missing.map(async (id) => {
      const response = await fetch(`./audio/cs/${wanted}/${id}.mp3`)
      if (!response.ok) throw new Error(`${id}: ${response.status}`)
      const data = await response.arrayBuffer()
      const blob = new Blob([data], { type: 'audio/mpeg' })
      const buffer = await decoder.decodeAudioData(data)
      // Mezitím mohl hráč vybrat jiný hlas.
      if (voice === wanted) clips.set(id, { url: URL.createObjectURL(blob), buffer })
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

/** Hlas telefonu, jen pro vlastní úkoly a jména bez nahrávky. Vrací false, když do 1,5 s nezačne mluvit. */
function speak(text: string): Promise<boolean> {
  // Po dvou selháních už na něj hra nečeká, další ťuknutí dá hlasu novou šanci.
  if (!('speechSynthesis' in window) || speechFailures >= 2) return Promise.resolve(false)
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    utterance = u
    u.lang = 'cs-CZ'
    const czech = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === 'cs-CZ')
    if (czech) u.voice = czech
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
    const endLimit = setTimeout(() => finish(started, true), 12_000)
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

export const audioInfo = () => ({
  context: context?.state ?? 'nezapnuto',
  session: 'audioSession' in navigator,
  voice,
  clips: `${CLIPS.filter((id) => clips.has(id)).length}/${CLIPS.length}`,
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
    ok = (await step()) && ok
    if (run !== generation) return true
  }
  return ok
}

const QUIP_CHANCE = 0.35
const usedQuips: Record<keyof typeof quips, number[]> = { turn: [], fall: [], win: [] }

export function createAnnouncer(players: Player[], options: Pick<SavedData, 'quips' | 'customTasks'>, special: () => 'tournament' | 'record' | null): Announcer {
  const index = (id: string) => players.findIndex((p) => p.id === id)
  const clip = (id: string) => () => playClip(id)

  /** Jméno bez nahrávky přečte hlas telefonu, a když mlčí, zazní pořadí: „První hráč“. */
  const name = (id: string) => async () => {
    const player = players[index(id)]!
    const clipId = `names/${nameSlug(player.name)}`
    if (clips.has(clipId)) return playClip(clipId)
    const run = generation
    if (await speak(player.name)) return true
    return run !== generation || playClip(`player-${index(id) + 1}`)
  }

  /** Hláška je jen na ozdobu: když nezazní, tah se tím nekazí. */
  const quip = (kind: keyof typeof quips, chance = 1) => async () => {
    if (!options.quips || Math.random() >= chance) return true
    const { value, used } = pickFresh(quips[kind].length, usedQuips[kind], Math.random)
    usedQuips[kind] = used
    await playClip(`quips/${kind}-${value}`)
    return true
  }

  const task = (i: number) => async () => {
    const custom = options.customTasks[i - tasks.length]
    if (custom === undefined) return playClip(`tasks/${i}`)
    const run = generation
    if (await speak(custom)) return true
    return run !== generation || playClip('custom')
  }

  const instruction = (turn: Turn): (() => Promise<boolean>)[] => {
    switch (turn.kind) {
      case 'move':
        return [clip(`${turn.limb}-${turn.color}`), quip('turn', QUIP_CHANCE)]
      case 'air':
      case 'joker':
        return [clip(`${turn.limb}-${turn.kind}`), quip('turn', QUIP_CHANCE)]
      case 'vanish':
        return [clip(`vanish-${turn.color}`)]
      case 'swap':
        return [clip('and'), name(turn.partnerId), clip('swap')]
      case 'task':
        return [task(turn.task)]
    }
  }

  return {
    start: () => sequence(clip('start')),
    name: (id) => sequence(name(id)),
    turn: (turn) => sequence(...instruction(turn)),
    out: (id) => sequence(name(id), clip('out'), quip('fall')),
    end: (id) => {
      const extra = special()
      if (id) return sequence(clip(extra === 'tournament' ? extra : 'winner'), name(id), quip('win'))
      return sequence(clip('solo-end'), extra === 'record' ? clip(extra) : quip('fall'))
    },
    stop: stopVoice,
  }
}

export const testSound = () => sequence(() => playClip('test'))
