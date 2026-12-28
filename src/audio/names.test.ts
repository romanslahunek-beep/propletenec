import { expect, it } from 'vitest'
import { SPECIALS } from '../game/engine'
import { CLIPS, extraClips } from './clips'
import { nameSlug } from './names'
import names from './names.json'
import { VOICES } from './voices'

it('najde jméno bez ohledu na háčky, velikost a mezery', () => {
  expect(nameSlug('Jiří')).toBe('jiri')
  expect(nameSlug(' jiri ')).toBe('jiri')
  expect(nameSlug('Xaverius')).toBeNull()
  expect(nameSlug('')).toBeNull()
})

it('žádná dvě jména nesdílejí nahrávku', () => {
  expect(new Set(names.map(nameSlug)).size).toBe(names.length)
})

it('každý hlas má nahraná všechna jména, úkoly i hlášky', () => {
  const files = Object.keys(import.meta.glob('/public/audio/cs/**/*.mp3'))
  const wanted = [
    ...CLIPS,
    ...extraClips(names, [...SPECIALS], true),
  ]
  const missing = VOICES.flatMap((v) => wanted.map((id) => `/public/audio/cs/${v.id}/${id}.mp3`)).filter(
    (f) => !files.includes(f),
  )
  expect(missing).toEqual([])
})
