import { describe, expect, it } from 'vitest'
import { addRecord, formatTime, type SoloRecord } from './records'
import { addWin, champion, currentScore, table } from './tournament'

describe('turnaj', () => {
  it('sčítá výhry a pozná vítěze', () => {
    let score = currentScore(null, ['a', 'b'], 2)
    for (const id of ['b', 'a', 'b']) {
      expect(champion(score, 2)).toBeNull()
      score = addWin(score, id)
    }
    expect(champion(score, 2)).toBe('b')
    expect(table(score)).toEqual([{ id: 'b', wins: 2 }, { id: 'a', wins: 1 }])
  })

  it('pokračuje se stejnými hráči i v jiném pořadí, jinak začne znovu', () => {
    const score = addWin(currentScore(null, ['a', 'b'], 3), 'a')
    expect(currentScore(score, ['b', 'a'], 3)).toBe(score)
    expect(currentScore(score, ['a', 'c'], 3).wins).toEqual({})
    expect(currentScore(score, ['a', 'b', 'c'], 3).wins).toEqual({})
    expect(currentScore(score, ['a', 'b'], 1).wins).toEqual({})
  })
})

describe('rekordy', () => {
  const r = (ms: number, turns = 1): SoloRecord => ({ name: 'Eva', ms, turns, date: '2026-12-28' })

  it('řadí podle času a pozná nový rekord', () => {
    const first = addRecord([], r(5000))
    expect(first.best).toBe(true)
    expect(addRecord(first.records, r(4000)).best).toBe(false)
    expect(addRecord(first.records, r(5000, 1)).best).toBe(false)
    expect(addRecord(first.records, r(5000, 2)).best).toBe(true)
  })

  it('nechá jen deset nejlepších', () => {
    let records: SoloRecord[] = []
    for (let i = 1; i <= 14; i++) records = addRecord(records, r(i * 1000)).records
    expect(records).toHaveLength(10)
    expect(records.at(-1)!.ms).toBe(5000)
  })

  it('formátuje čas', () => {
    expect([0, 9999, 61_000, 600_000].map(formatTime)).toEqual(['0:00', '0:09', '1:01', '10:00'])
  })
})
