/** Pravidla hry. Bez zvuku, časovačů a vzhledu, aby šla snadno testovat. */

export const LIMBS = ['lh', 'rh', 'lf', 'rf'] as const
export const COLORS = ['red', 'blue', 'yellow', 'green'] as const
export type Limb = (typeof LIMBS)[number]
export type Color = (typeof COLORS)[number]
export interface Move {
  limb: Limb
  color: Color
}

export const MAX_PLAYERS = 6

export interface Game {
  /** Pořadí hráčů od začátku hry, i s těmi, kdo už vypadli. */
  order: string[]
  out: string[]
  current: { playerId: string; move: Move } | null
  lastMoves: Record<string, Move>
  turns: number
  finished: boolean
  winnerId: string | null
}

export type Random = () => number

export function createGame(playerIds: string[]): Game {
  if (playerIds.length < 1 || playerIds.length > MAX_PLAYERS) {
    throw new Error(`Hra je pro 1 až ${MAX_PLAYERS} hráčů.`)
  }
  return {
    order: [...playerIds],
    out: [],
    current: null,
    lastMoves: {},
    turns: 0,
    finished: false,
    winnerId: null,
  }
}

export function activePlayers(game: Game): string[] {
  return game.order.filter((id) => !game.out.includes(id))
}

export function drawMove(previous: Move | undefined, random: Random): Move {
  const moves = LIMBS.flatMap((limb) => COLORS.map((color) => ({ limb, color }))).filter(
    (m) => m.limb !== previous?.limb || m.color !== previous.color,
  )
  return moves[Math.floor(random() * moves.length)]!
}

export function nextTurn(game: Game, random: Random = Math.random): Game {
  if (game.finished) return game
  const from = game.current ? game.order.indexOf(game.current.playerId) : -1
  const upcoming = game.order.map((_, i) => game.order[(from + 1 + i) % game.order.length]!)
  const playerId = upcoming.find((id) => !game.out.includes(id))!
  const move = drawMove(game.lastMoves[playerId], random)
  return {
    ...game,
    current: { playerId, move },
    lastMoves: { ...game.lastMoves, [playerId]: move },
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
