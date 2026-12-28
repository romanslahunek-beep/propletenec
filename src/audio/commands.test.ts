import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Ears, earsLog, matchCommand, type Command, type Hearing } from './commands'
import { setAudioSession } from './voice'

const sound = vi.hoisted(() => ({ stale: false, session: 'playback' }))
vi.mock('./voice', () => ({
  needsTap: () => sound.stale,
  setAudioSession: vi.fn((type: string) => (sound.session = type)),
}))

it.each([
  ['Další', 'next'],
  ['další tah prosím', 'next'],
  ['Zopakuj', 'repeat'],
  ['zopakuj to', 'repeat'],
  ['Pauza.', 'pause'],
  ['pokračuj', 'resume'],
  ['Spadl jsem', 'fell'],
  ['já jsem spadla', 'fell'],
  ['levá ruka na červenou', null],
  ['', null],
])('česky: %s → %s', (text, command) => expect(matchCommand(text, 'cs')).toBe(command))

it.each([
  ['Next', 'next'],
  ['repeat please', 'repeat'],
  ['Pause', 'pause'],
  ['Continue', 'resume'],
  ['I fell', 'fell'],
  ['left hand on red', null],
  ['další', null],
])('anglicky: %s → %s', (text, command) => expect(matchCommand(text, 'en')).toBe(command))

/** Napodobenina rozpoznávání v Safari. */
class FakeRecognition {
  static all: FakeRecognition[] = []
  static works = true
  lang = ''
  active = false
  onstart: (() => void) | null = null
  onresult: ((e: unknown) => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start() {
    FakeRecognition.all.push(this)
    this.active = true
    if (FakeRecognition.works) this.onstart?.()
  }
  abort() {
    this.active = false
  }
  say(transcript: string) {
    this.onresult?.({ results: [[{ transcript }]] })
  }
}
const last = () => FakeRecognition.all.at(-1)!

let commands: Command[]
let hearing: Hearing[]
let ears: Ears
let text: string

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { SpeechRecognition: FakeRecognition })
  FakeRecognition.all = []
  FakeRecognition.works = true
  sound.stale = false
  commands = []
  hearing = []
  ears = new Ears('cs', (c) => commands.push(c), (h) => hearing.push(h), (t) => (text = t))
})
afterEach(() => {
  ears.stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('při hlášení neposlouchá, při odpočtu ano', () => {
  ears.follow('announcing', true)
  expect(FakeRecognition.all).toHaveLength(0)
  ears.follow('countdown', true)
  expect(last().active).toBe(true)
  expect(sound.session).toBe('play-and-record')
  ears.follow('drawing', true)
  // Hned, ne až po chvíli: hlas už se chystá mluvit.
  expect(last().active).toBe(false)
  expect(sound.session).toBe('playback')
  expect(hearing).toEqual(['on', 'off'])
})

it('odpočet hlásí změny pořád dokola, poslech se tím nepřerušuje', () => {
  for (let i = 0; i < 20; i++) ears.follow('countdown', true)
  expect(FakeRecognition.all).toHaveLength(1)
})

it('provede povel a jiných slov si nevšímá', async () => {
  ears.follow('countdown', true)
  last().say('ty jo to je těžký')
  expect(text).toBe('ty jo to je těžký')
  last().onend?.()
  await vi.advanceTimersByTimeAsync(300)
  expect(FakeRecognition.all).toHaveLength(2)
  last().say('Další')
  await vi.advanceTimersByTimeAsync(0)
  expect(commands).toEqual(['next'])
  expect(earsLog.join()).toContain('„Další“')
})

it('pokračuj platí jen v pauze', async () => {
  ears.follow('countdown', true)
  last().say('pokračuj')
  await vi.advanceTimersByTimeAsync(300)
  expect(commands).toEqual([])
  ears.follow('paused', true)
  last().say('pokračuj')
  await vi.advanceTimersByTimeAsync(0)
  expect(commands).toEqual(['resume'])
})

it('zakázaný mikrofon povely vypne', async () => {
  ears.follow('countdown', true)
  last().onerror?.({ error: 'not-allowed' })
  await vi.advanceTimersByTimeAsync(1000)
  ears.follow('announcing', true)
  ears.follow('countdown', true)
  expect(FakeRecognition.all).toHaveLength(1)
  expect(hearing.at(-1)).toBe('failed')
  expect(sound.session).toBe('playback')
})

it('mikrofon, který se třikrát nespustí, to vzdá', async () => {
  FakeRecognition.works = false
  for (let i = 0; i < 4; i++) {
    ears.follow('countdown', true)
    await vi.advanceTimersByTimeAsync(5000)
    ears.follow('announcing', true)
    await vi.advanceTimersByTimeAsync(3000)
  }
  expect(FakeRecognition.all).toHaveLength(3)
  expect(hearing).toContain('failed')
})

it('výpadek zvuku povely vypne a po návratu do appky čeká na ťuknutí', () => {
  sound.stale = true
  ears.follow('paused', true)
  expect(FakeRecognition.all).toHaveLength(0)
  sound.stale = false
  ears.follow('announcing', true)
  ears.follow('countdown', false)
  expect(FakeRecognition.all).toHaveLength(0)
  expect(hearing).toEqual(['failed'])
  expect(setAudioSession).not.toHaveBeenLastCalledWith('play-and-record')
})
