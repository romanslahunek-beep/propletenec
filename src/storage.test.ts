import { expect, it } from 'vitest'
import { VOICES } from './audio/voices'
import { newPlayer, parse } from './storage'

const defaults = {
  helpSeen: false, voice: VOICES[0].id, specials: [], frequency: 'normal', customTasks: [], quips: false,
}
const anna = { id: '1', name: 'Anna', color: '#fff', avatar: '🦊' }

it('uložená data se vrátí beze změny', () => {
  const data = { players: [anna], selectedIds: ['1'], pauseSeconds: 15, helpSeen: true, voice: VOICES[1].id,
    specials: ['air', 'swap'], frequency: 'often', customTasks: ['Zatleskej očima.'], quips: true }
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
    specials: ['nesmysl'], frequency: 'xx', customTasks: [5, ''] }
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
