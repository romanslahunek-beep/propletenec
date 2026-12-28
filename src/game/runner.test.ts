import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Rules } from './engine'
import { DRAW_MS, GameRunner, VANISH_PAUSE_MS, type Announcer } from './runner'

const SPEECH = 2000
/** Jméno a tah jsou dvě hlášení za sebou. */
const TURN = SPEECH * 2
let log: string[]

function setup(players = ['a', 'b'], result = true, rules?: Rules) {
  const say = (what: string) => {
    log.push(what)
    return new Promise<boolean>((r) => setTimeout(() => r(result), SPEECH))
  }
  const announcer: Announcer = {
    name: (id) => say(`tah ${id}`),
    turn: ({ kind }) => (kind === 'move' ? wait(SPEECH).then(() => result) : say(kind)),
    start: () => say('start'),
    out: (id) => say(`pád ${id}`),
    end: (id) => say(`konec ${id}`),
    stop: () => {},
  }
  return new GameRunner(players, 5000, announcer, () => {}, rules)
}

beforeEach(() => {
  vi.useFakeTimers()
  log = []
})
afterEach(() => vi.useRealTimers())

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

it('běží sama bez dotyku a pauzu počítá až po dohlášení', async () => {
  const r = setup()
  void r.start()
  await pass(SPEECH)
  expect(log).toEqual(['start', 'tah a'])
  expect(r.state.phase).toBe('drawing')
  await pass(TURN + 4800)
  expect(log).toHaveLength(2)
  await pass(300)
  expect(log).toEqual(['start', 'tah a', 'tah b'])
  await pass(90_000)
  expect(log.length).toBeGreaterThan(9)
})

it('pauza zastaví hru a pokračování zopakuje stejný tah bez losování', async () => {
  const r = setup()
  void r.start()
  await pass(SPEECH + 500)
  r.pause()
  const { turn } = r.state.game.current!
  await pass(60_000)
  expect(log).toEqual(['start', 'tah a'])
  r.resume()
  expect(log.at(-1)).toBe('tah a')
  expect(r.state.phase).toBe('announcing')
  expect(r.state.game.current!.turn).toBe(turn)
  expect(r.state.game.turns).toBe(1)
})

it('další tah uprostřed hlášení nespustí dvojí odpočet', async () => {
  const r = setup()
  void r.start()
  await pass(SPEECH + 500)
  r.next()
  await pass(TURN + 4900)
  expect(log).toEqual(['start', 'tah a', 'tah b'])
  await pass(200)
  expect(log).toHaveLength(4)
})

it('po pádu hra sama pokračuje a pak vyhlásí vítěze', async () => {
  const r = setup(['a', 'b', 'c'])
  void r.start()
  await pass(SPEECH + TURN)
  r.chooseFallen()
  void r.fell('b')
  await pass(SPEECH)
  expect(log.slice(-2)).toEqual(['pád b', 'tah c'])
  void r.fell('c')
  await pass(60_000)
  expect(log.at(-1)).toBe('konec a')
  expect(r.state).toMatchObject({ phase: 'finished', game: { winnerId: 'a' } })
})

it('když zvuk selže, ohlásí to a hra běží dál', async () => {
  const r = setup(['a', 'b'], false)
  void r.start()
  await pass(SPEECH + TURN)
  expect(r.state.soundOk).toBe(false)
  await pass(5100)
  expect(r.state.game.turns).toBe(2)
})

it('po ukončení už nic nehlásí', async () => {
  const r = setup()
  void r.start()
  r.dispose()
  await pass(60_000)
  expect(log).toEqual(['start'])
})

it('losování trvá aspoň chvíli, i když jméno nezazní', async () => {
  const r = setup()
  ;(r as unknown as { announcer: Announcer }).announcer.name = () => Promise.resolve(false)
  r.next()
  await pass(DRAW_MS - 50)
  expect(r.state.phase).toBe('drawing')
  await pass(100)
  expect(r.state.phase).toBe('announcing')
})

it('výměna míst dá dvojnásobný čas, mizející barva krátký', async () => {
  for (const [special, ms] of [['swap', 10_000], ['vanish', VANISH_PAUSE_MS]] as const) {
    const r = setup(['a', 'b'], true, { specials: [special], chance: 1, taskCount: 0 })
    r.next()
    r.next()
    r.next()
    expect(r.state.game.current!.turn.kind).toBe(special)
    expect(r.state.countdownMs).toBe(ms)
    r.dispose()
  }
})
