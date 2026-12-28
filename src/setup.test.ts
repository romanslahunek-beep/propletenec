import { expect, it } from 'vitest'
import tasks from './game/tasks.json'
import { gameSetup } from './setup'
import { parse, type SavedData } from './storage'

const base = { ...parse(null), selectedIds: ['a', 'b'] }
const setup = (change: Partial<SavedData>) => gameSetup({ ...base, ...change })

it('s vypnutými volbami je hra čistý základ', () => {
  const { rules, pace, mode } = setup({})
  expect(rules.specials).toEqual([])
  expect(rules.kids).toBe(false)
  expect(pace).toEqual({ pauseMs: 10_000, minPauseMs: null })
  expect(mode).toBeNull()
})

it('dětský režim prodlouží pauzu, vynechá výměnu a vybere jen dětské úkoly', () => {
  const { rules, pace } = setup({ kids: true, speedUp: true, specials: ['task', 'swap'], customTasks: ['Pískej'] })
  expect(pace).toEqual({ pauseMs: 15_000, minPauseMs: null })
  expect(rules.specials).toEqual(['task'])
  expect(rules.tasks.length).toBeLessThan(tasks.length)
  expect(rules.tasks.at(-1)).toBe(tasks.length)
  expect(rules.tasks.slice(0, -1).every((i) => i < tasks.length)).toBe(true)
})

it('sólo výzva platí pro jednoho, turnaj pro víc hráčů', () => {
  const on = { soloChallenge: true, tournament: true }
  expect(setup({ ...on, selectedIds: ['a'] }).mode).toBe('solo')
  expect(setup(on).mode).toBe('tournament')
  expect(setup({ tournament: true, selectedIds: ['a'] }).mode).toBeNull()
})
