import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { GameRunner, type Announcer } from './runner'

const SPEECH = 2000
let log: string[]

function setup(players = ['a', 'b'], result = true) {
  const say = (what: string) => {
    log.push(what)
    return new Promise<boolean>((r) => setTimeout(() => r(result), SPEECH))
  }
  const announcer: Announcer = {
    turn: (id) => say(`tah ${id}`),
    start: () => say('start'),
    out: (id) => say(`pád ${id}`),
    end: (id) => say(`konec ${id}`),
    stop: () => {},
  }
  return new GameRunner(players, 5000, announcer, () => {})
}

beforeEach(() => {
  vi.useFakeTimers()
  log = []
})
afterEach(() => vi.useRealTimers())

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

it('běží sama bez dotyku a pauzu počítá až po dohlášení', async () => {
  const r = setup()
  void r.start()
  await wait(SPEECH)
  expect(log).toEqual(['start', 'tah a'])
  await wait(SPEECH + 4800)
  expect(log).toHaveLength(2)
  await wait(300)
  expect(log).toEqual(['start', 'tah a', 'tah b'])
  await wait(60_000)
  expect(log.length).toBeGreaterThan(9)
})

it('pauza zastaví hru a pokračování zopakuje stejný tah', async () => {
  const r = setup()
  void r.start()
  await wait(SPEECH + 500)
  r.pause()
  const { move } = r.state.game.current!
  await wait(60_000)
  expect(log).toEqual(['start', 'tah a'])
  r.resume()
  expect(log.at(-1)).toBe('tah a')
  expect(r.state.game.current!.move).toBe(move)
  expect(r.state.game.turns).toBe(1)
})

it('další tah uprostřed hlášení nespustí dvojí odpočet', async () => {
  const r = setup()
  void r.start()
  await wait(SPEECH + 500)
  r.next()
  await wait(SPEECH + 4900)
  expect(log).toEqual(['start', 'tah a', 'tah b'])
  await wait(200)
  expect(log).toHaveLength(4)
})

it('po pádu hra sama pokračuje a pak vyhlásí vítěze', async () => {
  const r = setup(['a', 'b', 'c'])
  void r.start()
  await wait(SPEECH * 2)
  r.chooseFallen()
  void r.fell('b')
  await wait(SPEECH)
  expect(log.slice(-2)).toEqual(['pád b', 'tah c'])
  void r.fell('c')
  await wait(60_000)
  expect(log.at(-1)).toBe('konec a')
  expect(r.state).toMatchObject({ phase: 'finished', game: { winnerId: 'a' } })
})

it('když zvuk selže, ohlásí to a hra běží dál', async () => {
  const r = setup(['a', 'b'], false)
  void r.start()
  await wait(SPEECH * 2)
  expect(r.state.soundOk).toBe(false)
  await wait(5100)
  expect(r.state.game.turns).toBe(2)
})

it('po ukončení už nic nehlásí', async () => {
  const r = setup()
  void r.start()
  r.dispose()
  await wait(60_000)
  expect(log).toEqual(['start'])
})
