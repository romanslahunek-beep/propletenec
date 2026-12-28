import { expect, it } from 'vitest'
import { SPECIALS } from '../game/engine'
import { CLIPS, extraClips } from './clips'
import { nameSlug } from './names'
import names from './names.json'
import quipsEn from './quips.en.json'
import quips from './quips.json'
import { LANGS, TASKS } from '../texts'
import { VOICES } from './voices'

it('najde jméno bez ohledu na háčky, velikost a mezery', () => {
  expect(nameSlug('Jiří')).toBe('jiri')
  expect(nameSlug(' jiri ')).toBe('jiri')
  expect(nameSlug('Tobík 🦖')).toBe('tobik')
  expect(nameSlug('🦖Kája')).toBe('kaja')
  expect(nameSlug('Edgar Novák')).toBe('edgar')
  expect(nameSlug('EDGAR2')).toBe('edgar')
  expect(nameSlug('Xaverius')).toBeNull()
  expect(nameSlug('Evangelina')).toBeNull()
  expect(nameSlug('')).toBeNull()
})

it('žádná dvě jména nesdílejí nahrávku', () => {
  expect(new Set(names.map(nameSlug)).size).toBe(names.length)
})

it('každý hlas má nahraná všechna jména a v obou jazycích pokyny, úkoly i hlášky', () => {
  const files = new Set(Object.keys(import.meta.glob('/public/audio/**/*.mp3')))
  const spoken = [...CLIPS, ...extraClips([], [...SPECIALS], true)]
  const wanted = [
    ...extraClips(names, [], false).map((id) => ['cs', id]),
    ...LANGS.flatMap(([lang]) => spoken.map((id) => [lang, id])),
  ]
  const missing = VOICES.flatMap((v) => wanted.map(([lang, id]) => `/public/audio/${lang}/${v.id}/${id}.mp3`)).filter(
    (f) => !files.has(f),
  )
  expect(missing).toEqual([])
})

it('oba jazyky mají stejně úkolů i hlášek', () => {
  expect(TASKS.en.length).toBe(TASKS.cs.length)
  const sizes = (q: Record<string, string[]>) => Object.entries(q).map(([kind, list]) => [kind, list.length])
  expect(sizes(quipsEn)).toEqual(sizes(quips))
})
