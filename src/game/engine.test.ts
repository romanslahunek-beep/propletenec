import { describe, expect, it } from 'vitest'
import {
  activePlayers, createGame, nextTurn, pickFresh, playerFell, SPECIALS, VANISH_TURNS,
  type Game, type Rules, type Special, type Turn,
} from './engine'

const play = (game: Game, turns: number) => {
  const seen: string[] = []
  for (let i = 0; i < turns; i++) {
    game = nextTurn(game)
    seen.push(game.current!.playerId!)
  }
  return { game, seen }
}

/** Dlouhá hra, ve které je speciální tah, kdykoli to jde. */
const history = (specials: Special[], players = ['a', 'b', 'c'], rules: Partial<Rules> = {}, length = 1500) => {
  const all: Game[] = []
  let game = createGame(players, { specials, chance: 0.5, tasks: [3, 7, 8, 20, 41], kids: false, ...rules })
  for (let i = 0; i < length; i++) all.push((game = nextTurn(game)))
  return all
}
const kinds = (games: Game[]) => new Set(games.map((g) => g.current!.turn.kind))
const turnsOf = <K extends Turn['kind']>(games: Game[], kind: K) =>
  games.map((g) => g.current!.turn).filter((t) => t.kind === kind) as Extract<Turn, { kind: K }>[]

describe('základní losování', () => {
  it('umí právě 16 tahů a nic speciálního', () => {
    const games = history([])
    expect(kinds(games)).toEqual(new Set(['move']))
    expect(new Set(games.map((g) => JSON.stringify(g.current!.turn))).size).toBe(16)
  })

  it.each([[[] as Special[]], [[...SPECIALS]]])('stejný hráč nedostane dvakrát po sobě totéž (%s)', (specials) => {
    for (const players of [['a'], ['a', 'b'], ['a', 'b', 'c']]) {
      const last: Record<string, string> = {}
      for (const { current } of history(specials, players)) {
        if (!current!.playerId) continue
        const key = JSON.stringify(current!.turn)
        expect(key).not.toBe(last[current!.playerId])
        last[current!.playerId] = key
      }
    }
  })
})

describe('střídání a pády', () => {
  it('střídá hráče v pořadí', () => {
    expect(play(createGame(['a', 'b', 'c']), 5).seen).toEqual(['a', 'b', 'c', 'a', 'b'])
  })

  it('po pádu hráče na tahu pokračuje další v pořadí', () => {
    const { game } = play(createGame(['a', 'b', 'c']), 2)
    expect(play(playerFell(game, 'b'), 3).seen).toEqual(['c', 'a', 'c'])
  })

  it('po pádu jiného hráče ho přeskočí', () => {
    const { game } = play(createGame(['a', 'b', 'c']), 1)
    expect(play(playerFell(game, 'b'), 3).seen).toEqual(['c', 'a', 'c'])
  })

  it('poslední na podložce vyhrává', () => {
    let { game } = play(createGame(['a', 'b', 'c']), 4)
    game = playerFell(game, 'c')
    expect(game.finished).toBe(false)
    game = playerFell(game, 'a')
    expect(game).toMatchObject({ finished: true, winnerId: 'b' })
    expect(nextTurn(game)).toBe(game)
  })

  it('sólo hra končí pádem bez vítěze', () => {
    const { game, seen } = play(createGame(['a']), 3)
    expect(seen).toEqual(['a', 'a', 'a'])
    expect(playerFell(game, 'a')).toMatchObject({ finished: true, winnerId: null, turns: 3 })
  })

  it('stejný pád podruhé nic nezmění', () => {
    const game = playerFell(createGame(['a', 'b', 'c']), 'a')
    expect(playerFell(game, 'a')).toBe(game)
    expect(activePlayers(game)).toEqual(['b', 'c'])
  })

  it('odmítne 0 a 7 hráčů', () => {
    expect(() => createGame([])).toThrow()
    expect(() => createGame(['1', '2', '3', '4', '5', '6', '7'])).toThrow()
  })
})

describe('speciální tahy', () => {
  it.each(SPECIALS)('%s: losuje se jen zapnutý druh', (special) => {
    expect(kinds(history([special]))).toEqual(new Set(['move', special]))
  })

  it('první kolo je vždy obyčejné', () => {
    for (let i = 0; i < 50; i++) {
      const first = history([...SPECIALS], ['a', 'b', 'c'], { chance: 1 }, 3)
      expect(kinds(first)).toEqual(new Set(['move']))
    }
  })

  it('četnost odpovídá nastavení', () => {
    const games = history(['air'], ['a', 'b'], { chance: 0.2 })
    expect(turnsOf(games, 'air').length / games.length).toBeCloseTo(0.2, 1)
  })

  it('mizející barva chybí přesně tři tahy a nikomu nevezme tah', () => {
    const games = history(['vanish'])
    const order = games.filter((g) => g.current!.playerId).map((g) => g.current!.playerId)
    order.forEach((id, i) => expect(id).toBe(['a', 'b', 'c'][i % 3]))
    let checked = 0
    games.forEach((g, i) => {
      const { turn } = g.current!
      if (turn.kind !== 'vanish' || i + VANISH_TURNS + 1 >= games.length) return
      checked++
      const during = games.slice(i + 1, i + 1 + VANISH_TURNS)
      expect(during.map((x) => x.vanished?.turnsLeft)).toEqual([3, 2, 1])
      for (const x of during) expect(x.current!.turn).not.toMatchObject({ color: turn.color })
      const after = games[i + 1 + VANISH_TURNS]!
      if (after.current!.turn.kind !== 'vanish') expect(after.vanished).toBeNull()
    })
    expect(checked).toBeGreaterThan(50)
  })

  it('výměna míst je jen s jiným hráčem, který je ve hře', () => {
    const { game } = play(createGame(['a', 'b', 'c'], { specials: ['swap'], chance: 1, tasks: [], kids: false }), 3)
    let g = playerFell(game, 'b')
    for (let i = 0; i < 200; i++) {
      g = nextTurn(g)
      const { playerId, turn } = g.current!
      if (turn.kind === 'swap') expect([playerId, turn.partnerId].sort()).toEqual(['a', 'c'])
    }
  })

  it('výměna míst v sólo hře nikdy nepadne', () => {
    expect(kinds(history(['swap'], ['a']))).toEqual(new Set(['move']))
  })

  it('úkoly se opakují, až když se vystřídají všechny', () => {
    const tasks = turnsOf(history(['task']), 'task').map((t) => t.task)
    expect(new Set(tasks.slice(0, 5)).size).toBe(5)
    tasks.forEach((t, i) => expect(t).not.toBe(tasks[i + 1]))
  })
})

it('dětský režim nikdy neroztáhne hráče přes celou podložku', () => {
  const at: Record<string, Partial<Record<string, string>>> = {}
  const seen = new Set<string>()
  for (const { current } of history([], ['a', 'b'], { kids: true })) {
    const { turn, playerId } = current!
    if (turn.kind !== 'move') continue
    at[playerId!] = { ...at[playerId!], [turn.limb]: turn.color }
    const colors = Object.values(at[playerId!]!)
    expect(colors.includes('green') && colors.includes('red')).toBe(false)
    seen.add(`${turn.limb}-${turn.color}`)
  }
  expect(seen.size).toBe(16)
})

it('pickFresh zvládne i jedinou položku', () => {
  const first = pickFresh(1, [], Math.random)
  expect(pickFresh(1, first.used, Math.random).value).toBe(0)
})
