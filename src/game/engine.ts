/** Pravidla hry. Bez zvuku, časovačů a vzhledu, aby šla snadno testovat. */

export const LIMBS = ['lh', 'rh', 'lf', 'rf'] as const
export const COLORS = ['red', 'blue', 'yellow', 'green'] as const
export type Limb = (typeof LIMBS)[number]
export type Color = (typeof COLORS)[number]

export const MAX_PLAYERS = 6
export const VANISH_TURNS = 3

export type Turn =
  | { kind: 'move'; limb: Limb; color: Color }
  /** Končetina do vzduchu až do dalšího tahu hráče. */
  | { kind: 'air'; limb: Limb }
  /** Barvu si vybere hráč. */
  | { kind: 'joker'; limb: Limb }
  | { kind: 'task'; task: number }
  | { kind: 'swap'; partnerId: string }
  /** Oznámení pro všechny, nikomu nebere tah. */
  | { kind: 'vanish'; color: Color }

export const SPECIALS = ['air', 'task', 'vanish', 'joker', 'swap'] as const
export type Special = (typeof SPECIALS)[number]

export interface Rules {
  specials: Special[]
  /** Pravděpodobnost speciálního tahu, 0 až 1. */
  chance: number
  /** Kolik úkolů je na výběr, přibalených i vlastních. */
  taskCount: number
}

export const BASIC_RULES: Rules = { specials: [], chance: 0, taskCount: 0 }

export interface Game {
  rules: Rules
  /** Pořadí hráčů od začátku hry, i s těmi, kdo už vypadli. */
  order: string[]
  out: string[]
  /** U mizející barvy je playerId null. */
  current: { playerId: string | null; turn: Turn } | null
  /** Kdo hrál naposledy, od něj se pokračuje v pořadí. */
  lastPlayer: string | null
  lastTurns: Record<string, Turn>
  /** turnsLeft počítá i tah, který se právě hraje. */
  vanished: { color: Color; turnsLeft: number } | null
  usedTasks: number[]
  turns: number
  finished: boolean
  winnerId: string | null
}

export type Random = () => number

export function createGame(playerIds: string[], rules: Rules = BASIC_RULES): Game {
  if (playerIds.length < 1 || playerIds.length > MAX_PLAYERS) {
    throw new Error(`Hra je pro 1 až ${MAX_PLAYERS} hráčů.`)
  }
  return {
    rules,
    order: [...playerIds],
    out: [],
    current: null,
    lastPlayer: null,
    lastTurns: {},
    vanished: null,
    usedTasks: [],
    turns: 0,
    finished: false,
    winnerId: null,
  }
}

export function activePlayers(game: Game): string[] {
  return game.order.filter((id) => !game.out.includes(id))
}

const pick = <T>(items: T[], random: Random): T => items[Math.floor(random() * items.length)]!

/**
 * Vybere číslo 0 až count-1. Opakuje, až když se vystřídala všechna, a nikdy hned po sobě.
 * Číslu avoid se vyhne, pokud je z čeho vybírat.
 */
export function pickFresh(count: number, used: number[], random: Random, avoid?: number) {
  const all = Array.from({ length: count }, (_, i) => i).filter((i) => i !== avoid || count === 1)
  let fresh = all.filter((i) => !used.includes(i))
  if (fresh.length === 0) {
    const others = all.filter((i) => i !== used.at(-1))
    used = []
    fresh = others.length > 0 ? others : all
  }
  const value = pick(fresh, random)
  return { value, used: [...used, value] }
}

const same = (a: Turn, b: Turn | undefined) => JSON.stringify(a) === JSON.stringify(b)

/** Všechny tahy daného druhu, které hráč teď může dostat. */
function options(game: Game, kind: Exclude<Turn['kind'], 'task' | 'vanish'>, playerId: string): Turn[] {
  const colors = COLORS.filter((c) => c !== game.vanished?.color)
  const all: Turn[] =
    kind === 'swap'
      ? activePlayers(game).filter((id) => id !== playerId).map((partnerId) => ({ kind, partnerId }))
      : kind === 'move'
        ? LIMBS.flatMap((limb) => colors.map((color) => ({ kind, limb, color })))
        : LIMBS.map((limb) => ({ kind, limb }))
  return all.filter((t) => !same(t, game.lastTurns[playerId]))
}

/** Barva se vrátí, až když se její poslední tah dohraje. */
function countVanished({ vanished, current }: Game): Game['vanished'] {
  if (!vanished || current?.turn.kind === 'vanish') return vanished
  return vanished.turnsLeft > 1 ? { ...vanished, turnsLeft: vanished.turnsLeft - 1 } : null
}

export function nextTurn(before: Game, random: Random = Math.random): Game {
  if (before.finished) return before
  const game = { ...before, vanished: countVanished(before) }
  const from = game.lastPlayer ? game.order.indexOf(game.lastPlayer) : -1
  const upcoming = game.order.map((_, i) => game.order[(from + 1 + i) % game.order.length]!)
  const playerId = upcoming.find((id) => !game.out.includes(id))!

  // První kolo je vždy obyčejné, ať mají všichni o co se opřít.
  const { specials, chance, taskCount } = game.rules
  const special = specials.length > 0 && game.turns >= game.order.length && random() < chance
  const possible = specials.filter(
    (kind) =>
      (kind === 'vanish' && !game.vanished) ||
      (kind === 'task' && taskCount > 0) ||
      ((kind === 'air' || kind === 'joker' || kind === 'swap') && options(game, kind, playerId).length > 0),
  )
  const kind = special && possible.length > 0 ? pick(possible, random) : 'move'

  if (kind === 'vanish') {
    const color = pick([...COLORS], random)
    return {
      ...game,
      current: { playerId: null, turn: { kind, color } },
      vanished: { color, turnsLeft: VANISH_TURNS },
    }
  }

  let turn: Turn
  let usedTasks = game.usedTasks
  if (kind === 'task') {
    const last = game.lastTurns[playerId]
    const fresh = pickFresh(taskCount, usedTasks, random, last?.kind === 'task' ? last.task : undefined)
    turn = { kind, task: fresh.value }
    usedTasks = fresh.used
  } else {
    turn = pick(options(game, kind, playerId), random)
  }
  return {
    ...game,
    current: { playerId, turn },
    lastPlayer: playerId,
    lastTurns: { ...game.lastTurns, [playerId]: turn },
    usedTasks,
    turns: game.turns + 1,
  }
}

export function playerFell(game: Game, playerId: string): Game {
  if (game.finished || !activePlayers(game).includes(playerId)) return game
  const next = { ...game, out: [...game.out, playerId] }
  const left = activePlayers(next)
  // Ve více hráčích vyhrává poslední na podložce, sólo hra končí pádem.
  if (game.order.length > 1 && left.length === 1) {
    return { ...next, finished: true, winnerId: left[0]! }
  }
  return left.length === 0 ? { ...next, finished: true } : next
}
