import { describe, expect, it } from 'vitest'
import { activePlayers, createGame, drawMove, nextTurn, playerFell, type Game } from './engine'

const play = (game: Game, turns: number) => {
  const seen: string[] = []
  for (let i = 0; i < turns; i++) {
    game = nextTurn(game)
    seen.push(game.current!.playerId)
  }
  return { game, seen }
}

describe('losování', () => {
  it('umí všech 16 tahů', () => {
    const all = new Set(
      Array.from({ length: 16 }, (_, i) => {
        const m = drawMove(undefined, () => i / 16)
        return `${m.limb}-${m.color}`
      }),
    )
    expect(all.size).toBe(16)
  })

  it('nikdy nezopakuje předchozí tah a ostatních 15 nechá', () => {
    const previous = { limb: 'rh', color: 'blue' } as const
    const all = new Set(
      Array.from({ length: 15 }, (_, i) => {
        const m = drawMove(previous, () => (i + 0.5) / 15)
        return `${m.limb}-${m.color}`
      }),
    )
    expect(all.size).toBe(15)
    expect(all.has('rh-blue')).toBe(false)
  })

  it('stejný hráč nedostane dvakrát po sobě totéž ani v dlouhé hře', () => {
    let game = createGame(['a', 'b', 'c'])
    const last: Record<string, string> = {}
    for (let i = 0; i < 3000; i++) {
      game = nextTurn(game)
      const { playerId, move } = game.current!
      const key = `${move.limb}-${move.color}`
      expect(key).not.toBe(last[playerId])
      last[playerId] = key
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
