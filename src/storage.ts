/** Trvalé uložení hráčů a nastavení v telefonu. */
import { VOICES, type VoiceId } from './audio/voices'
import { MAX_PLAYERS, SPECIALS, type Special } from './game/engine'

export interface Player {
  id: string
  name: string
  color: string
  avatar: string
}

/** Pravděpodobnost, že místo obyčejného tahu přijde speciální. */
export const FREQUENCY = { rare: 0.12, normal: 0.25, often: 0.45 }
export type Frequency = keyof typeof FREQUENCY

export interface SavedData {
  players: Player[]
  selectedIds: string[]
  pauseSeconds: number
  helpSeen: boolean
  voice: VoiceId
  specials: Special[]
  frequency: Frequency
  customTasks: string[]
  quips: boolean
}

export const MIN_PAUSE = 5
export const MAX_PAUSE = 30
export const NAME_LENGTH = 14
export const TASK_LENGTH = 80
export const PLAYER_COLORS = ['#ff7a45', '#9b5cff', '#ff5fa2', '#12a8a0', '#5b7cfa', '#a8743a']
export const AVATARS = ['🦊', '🐙', '🐸', '🦁', '🐼', '🦄', '🐵', '🐧', '🦖', '🐯', '🐨', '🦩']

const KEY = 'propletenec'

const isPlayer = (p: unknown): p is Player => {
  const x = p as Player | null
  return [x?.id, x?.name, x?.color, x?.avatar].every((v) => typeof v === 'string' && v !== '')
}

/** Poškozená nebo chybějící část se nahradí výchozí hodnotou, zbytek zůstane. */
export function parse(raw: string | null): SavedData {
  let saved: Partial<SavedData> = {}
  try {
    saved = JSON.parse(raw ?? '{}') ?? {}
  } catch {
    // Nečitelná data: začneme s prázdnými.
  }
  const players = Array.isArray(saved.players) ? saved.players.filter(isPlayer) : []
  const ids = players.map((p) => p.id)
  const selected = Array.isArray(saved.selectedIds) ? saved.selectedIds : []
  const pause = Number(saved.pauseSeconds)
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  return {
    players,
    selectedIds: selected.filter((id) => ids.includes(id)).slice(0, MAX_PLAYERS),
    pauseSeconds: pause ? Math.min(MAX_PAUSE, Math.max(MIN_PAUSE, pause)) : 10,
    helpSeen: saved.helpSeen === true,
    voice: (VOICES.find((v) => v.id === saved.voice) ?? VOICES[0]).id,
    specials: SPECIALS.filter((s) => list(saved.specials).includes(s)),
    frequency: Object.keys(FREQUENCY).find((f) => f === saved.frequency) as Frequency ?? 'normal',
    customTasks: list(saved.customTasks).filter((t): t is string => typeof t === 'string' && t !== ''),
    quips: saved.quips === true,
  }
}

export const load = () => parse(localStorage.getItem(KEY))

/** Vrací false, když telefon uložení odmítne. */
export function save(data: SavedData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

/** Nový hráč dostane barvu a avatar, které ještě nikdo nemá. */
export function newPlayer(name: string, players: Player[]): Player {
  const free = (options: string[], used: string[]) =>
    options.find((o) => !used.includes(o)) ?? options[players.length % options.length]!
  return {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    name,
    color: free(PLAYER_COLORS, players.map((p) => p.color)),
    avatar: free(AVATARS, players.map((p) => p.avatar)),
  }
}
