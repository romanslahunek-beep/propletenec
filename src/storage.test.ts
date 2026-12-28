import { expect, it } from 'vitest'
import { VOICES } from './audio/voices'
import { newPlayer, parse } from './storage'

const defaults = {
  helpSeen: false, voice: VOICES[0].id, specials: [], frequency: 'normal', customTasks: [], quips: false,
  speedUp: false, minPauseSeconds: 4, kids: false, soloChallenge: false, tournament: false, tournamentWins: 3,
  score: null, records: [], lang: 'cs', music: false, musicVolume: 50, effects: false, effectsVolume: 60, commands: false,
}
const anna = { id: '1', name: 'Anna', color: '#fff', avatar: '🦊' }

it('uložená data se vrátí beze změny', () => {
  const data = { players: [anna], selectedIds: ['1'], pauseSeconds: 15, helpSeen: true, voice: VOICES[1].id,
    specials: ['air', 'swap'], frequency: 'often', customTasks: ['Zatleskej očima.'], quips: true,
    speedUp: true, minPauseSeconds: 6, kids: false, soloChallenge: true, tournament: true, tournamentWins: 5,
    score: { playerIds: ['1'], wins: { '1': 2 } }, records: [{ name: 'Anna', ms: 5000, turns: 3, date: '2026-12-28' }],
    lang: 'en', music: true, musicVolume: 80, effects: true, effectsVolume: 30, commands: false }
  expect(parse(JSON.stringify(data))).toEqual(data)
})

it('prázdná nebo poškozená data dají výchozí hodnoty', () => {
  const empty = { players: [], selectedIds: [], pauseSeconds: 10, ...defaults }
  for (const raw of [null, '', 'null', '{rozbité', '[]', '{"players":5}']) {
    expect(parse(raw)).toEqual(empty)
  }
})

it('zahodí vadného hráče, neznámý výběr a srovná pauzu do mezí', () => {
  const raw = { players: [anna, { id: '2' }, null], selectedIds: ['1', '2', '9'], pauseSeconds: 99, voice: 'neznámý',
    specials: ['nesmysl'], frequency: 'xx', customTasks: [5, ''],
    score: { playerIds: 3 }, records: [null, { name: 'x' }], tournamentWins: 'x' }
  expect(parse(JSON.stringify(raw))).toEqual({
    players: [anna],
    selectedIds: ['1'],
    pauseSeconds: 30,
    ...defaults,
  })
})

it('noví hráči mají různé barvy i avatary', () => {
  const players = ['a', 'b', 'c', 'd', 'e', 'f'].reduce<ReturnType<typeof newPlayer>[]>(
    (all, n) => [...all, newPlayer(n, all)],
    [],
  )
  expect(new Set(players.map((p) => p.color)).size).toBe(6)
  expect(new Set(players.map((p) => p.avatar)).size).toBe(6)
})

it('pauza jde nastavit od 2 do 30 sekund', () => {
  const pause = (pauseSeconds: number) => parse(JSON.stringify({ pauseSeconds })).pauseSeconds
  expect([1, 2, 3, 30, 31].map(pause)).toEqual([2, 2, 3, 30, 30])
})

it('dřívějším uživatelům zůstane čeština a vypnuté zvuky navíc', () => {
  expect(parse('{"voice":"M1"}')).toMatchObject({ lang: 'cs', voice: 'M1', music: false, effects: false, commands: false })
})

it('povely hlasem vypnou hudbu', () => {
  expect(parse('{"music":true,"commands":true}')).toMatchObject({ music: false, commands: true })
})
