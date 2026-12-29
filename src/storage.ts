/** Trvalé uložení hráčů a nastavení v telefonu. */
import { VOICES, type VoiceId } from './audio/voices'
import { MAX_PLAYERS, SPECIALS, type Special } from './game/engine'
import type { SoloRecord } from './game/records'
import type { Score } from './game/tournament'
import { LANGS, type Lang } from './texts'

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
  lang: Lang
  voice: VoiceId
  specials: Special[]
  frequency: Frequency
  customTasks: string[]
  quips: boolean
  music: boolean
  /** Hlasitosti v procentech. */
  musicVolume: number
  effects: boolean
  effectsVolume: number
  /** Povely hlasem, vylučují se s hudbou. */
  commands: boolean
  speedUp: boolean
  minPauseSeconds: number
  kids: boolean
  soloChallenge: boolean
  tournament: boolean
  tournamentWins: number
  /** Rozehraný turnaj. */
  score: Score | null
  records: SoloRecord[]
}

export const MIN_PAUSE = 2
export const MAX_PAUSE = 30
export const MIN_WINS = 2
export const MAX_WINS = 10
export const MIN_VOLUME = 10
export const NAME_LENGTH = 14
export const TASK_LENGTH = 80
export const PLAYER_COLORS = ['#ff7a45', '#9b5cff', '#ff5fa2', '#12a8a0', '#5b7cfa', '#a8743a']
export const AVATARS = ['🦊', '🐙', '🐸', '🦁', '🐼', '🦄', '🐵', '🐧', '🦖', '🐯', '🐨', '🦩']

const KEY = 'propletenec'

const isPlayer = (p: unknown): p is Player => {
  const x = p as Player | null
  return [x?.id, x?.name, x?.color, x?.avatar].every((v) => typeof v === 'string' && v !== '')
}

const isRecord = (r: unknown): r is SoloRecord => {
  const x = r as SoloRecord | null
  return typeof x?.name === 'string' && Number.isFinite(x.ms) && Number.isFinite(x.turns) && typeof x.date === 'string'
}

const isScore = (s: unknown): s is Score => {
  const x = s as Score | null
  return Array.isArray(x?.playerIds) && typeof x.wins === 'object' && x.wins !== null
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
  const range = (value: unknown, min: number, max: number, fallback: number) =>
    Number(value) ? Math.min(max, Math.max(min, Number(value))) : fallback
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  return {
    players,
    selectedIds: selected.filter((id) => ids.includes(id)).slice(0, MAX_PLAYERS),
    pauseSeconds: range(saved.pauseSeconds, MIN_PAUSE, MAX_PAUSE, 10),
    helpSeen: saved.helpSeen === true,
    lang: LANGS.find(([l]) => l === saved.lang)?.[0] ?? 'cs',
    voice: (VOICES.find((v) => v.id === saved.voice) ?? VOICES[0]).id,
    specials: SPECIALS.filter((s) => list(saved.specials).includes(s)),
    frequency: Object.keys(FREQUENCY).find((f) => f === saved.frequency) as Frequency ?? 'normal',
    customTasks: list(saved.customTasks).filter((t): t is string => typeof t === 'string' && t !== ''),
    quips: saved.quips === true,
    music: saved.music === true && saved.commands !== true,
    musicVolume: range(saved.musicVolume, MIN_VOLUME, 100, 50),
    effects: saved.effects === true,
    effectsVolume: range(saved.effectsVolume, MIN_VOLUME, 100, 60),
    commands: saved.commands === true,
    speedUp: saved.speedUp === true,
    minPauseSeconds: range(saved.minPauseSeconds, MIN_PAUSE, MAX_PAUSE, 4),
    kids: saved.kids === true,
    soloChallenge: saved.soloChallenge === true,
    tournament: saved.tournament === true,
    tournamentWins: range(saved.tournamentWins, MIN_WINS, MAX_WINS, 3),
    score: isScore(saved.score) ? saved.score : null,
    records: list(saved.records).filter(isRecord),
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

const QUIPS_KEY = 'propletenec-quips'

/** Už řečené hlášky podle druhu, aby se neopakovaly ani po zavření appky. */
export function loadHeardQuips(): Record<string, number[]> {
  try {
    return JSON.parse(localStorage.getItem(QUIPS_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export function saveHeardQuips(heard: Record<string, number[]>) {
  try {
    localStorage.setItem(QUIPS_KEY, JSON.stringify(heard))
  } catch {
    // Bez uložení se hláška jen může dřív zopakovat.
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
