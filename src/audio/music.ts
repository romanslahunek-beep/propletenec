/** Hudba a zvukové efekty. Všechno skládá tenhle kód z jednoduchých tónů, žádné cizí nahrávky. */
import type { RunnerState } from '../game/runner'
import type { SavedData } from '../storage'
import { audioContext } from './voice'

const RATE = 44_100
const EIGHTH = 60 / 112 / 2
const REST = 0

// Osm taktů po osmi osminách, čísla jsou MIDI noty. Konec je tichý, aby smyčka navázala bez lupnutí.
const MELODY = [
  [76, REST, 79, 76, REST, 74, 72, REST],
  [72, REST, 76, 72, REST, 71, 69, REST],
  [69, REST, 72, 77, REST, 76, 74, REST],
  [74, REST, 71, 74, REST, 79, REST, REST],
  [79, REST, 76, 79, REST, 84, 79, REST],
  [76, REST, 72, 76, REST, 81, 76, REST],
  [77, REST, 74, 77, REST, 76, 74, REST],
  [74, 71, 74, 79, REST, REST, REST, REST],
]
const CHORDS = [[60, 64, 67], [57, 60, 64], [57, 60, 65], [55, 59, 62], [60, 64, 67], [57, 60, 64], [57, 62, 65], [55, 59, 62]]
const BASS = [48, 45, 53, 55, 48, 45, 50, 55]

const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12)

interface Tone {
  at: number
  from: number
  to?: number
  length: number
  volume: number
  type?: OscillatorType
}

function tone(ctx: BaseAudioContext, target: AudioNode, { at, from, to = from, length, volume, type = 'triangle' }: Tone) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(target)
  osc.start(at)
  osc.stop(at + length)
}

/** Vykreslí smyčku předem, za hry pak telefon jen přehrává. */
export function renderLoop(): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, Math.round(EIGHTH * 64 * RATE), RATE)
  MELODY.forEach((bar, i) => {
    const start = i * 8 * EIGHTH
    bar.forEach((note, j) => {
      if (note === REST) return
      const at = start + j * EIGHTH
      tone(ctx, ctx.destination, { at, from: frequency(note), length: 0.45, volume: 0.3 })
      tone(ctx, ctx.destination, { at, from: frequency(note + 12), length: 0.15, volume: 0.08, type: 'sine' })
    })
    for (const j of [2, 6]) {
      for (const note of CHORDS[i]!) tone(ctx, ctx.destination, { at: start + j * EIGHTH, from: frequency(note), length: 0.22, volume: 0.09 })
    }
    for (const j of [0, 3, 4]) tone(ctx, ctx.destination, { at: start + j * EIGHTH, from: frequency(BASS[i]!), length: 0.35, volume: 0.28 })
  })
  return ctx.startRendering()
}

let loop: Promise<AudioBuffer> | null = null
let playing: { ctx: AudioContext; source: AudioBufferSourceNode; gain: GainNode } | null = null
let level = 0

/** Plynule změní hlasitost hudby, nula ji zastaví. */
async function setMusic(wanted: number) {
  level = wanted
  const ctx = audioContext()
  // Po ťuknutí může mít appka nový zvukový výstup, stará hudba v něm nehraje.
  if (playing && playing.ctx !== ctx) playing = null
  if (!playing && level > 0 && ctx) {
    const buffer = await (loop ??= renderLoop())
    if (playing || level === 0 || ctx !== audioContext()) return
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.value = 0
    source.connect(gain).connect(ctx.destination)
    source.start()
    playing = { ctx, source, gain }
  }
  if (!playing) return
  playing.gain.gain.setTargetAtTime(level, playing.ctx.currentTime, 0.12)
  if (level === 0) {
    playing.source.stop(playing.ctx.currentTime + 0.6)
    playing = null
  }
}

/** Posuvník 0–100 na hlasitost. Druhá mocnina, protože tak hlasitost vnímá ucho. */
const loudness = (percent: number) => (percent / 100) ** 2

/** Při hlášení zůstane z hudby jen tichý podkres. */
const DUCKED = 0.15

type Effect = 'draw' | 'tick' | 'fall' | 'win'
export const FANFARE_MS = 1000

const EFFECTS: Record<Effect, Tone[]> = {
  // Válec zpomaluje a na konci cinkne.
  draw: [
    ...[0, 0.05, 0.11, 0.18, 0.27, 0.38, 0.53, 0.73].map((at) => ({ at, from: 900, to: 500, length: 0.04, volume: 0.25 })),
    { at: 0.98, from: 1319, length: 0.22, volume: 0.35 },
  ],
  tick: [{ at: 0, from: 880, length: 0.09, volume: 0.4 }],
  fall: [
    { at: 0, from: 900, to: 140, length: 0.55, volume: 0.45 },
    { at: 0.55, from: 160, to: 70, length: 0.25, volume: 0.7 },
  ],
  win: [
    ...[523, 659, 784].map((from, i) => ({ at: i * 0.13, from, length: 0.2, volume: 0.4 })),
    ...[523, 659, 784, 1047].map((from) => ({ at: 0.39, from, length: 0.6, volume: 0.22 })),
  ],
}

function playEffect(effect: Effect, percent: number) {
  const ctx = audioContext()
  if (ctx?.state !== 'running') return
  const gain = ctx.createGain()
  gain.gain.value = loudness(percent)
  gain.connect(ctx.destination)
  for (const t of EFFECTS[effect]) tone(ctx, gain, { ...t, at: ctx.currentTime + 0.02 + t.at })
}

type Sounds = Pick<SavedData, 'music' | 'musicVolume' | 'effects' | 'effectsVolume' | 'commands'>

/** Doprovod jedné hry, řídí se tím, co se v ní zrovna děje. */
export function createSoundtrack(data: Sounds) {
  let last: RunnerState | null = null
  let lastSecond = 0

  return {
    follow(state: RunnerState) {
      const { phase } = state
      if (phase !== last?.phase) {
        // Hudba by mikrofonu přehlušila povely.
        const music = data.music && !data.commands ? loudness(data.musicVolume) : 0
        const speaking = phase === 'drawing' || phase === 'announcing'
        void setMusic(phase === 'countdown' ? music : speaking ? music * DUCKED : 0)
      }
      if (data.effects) {
        if (phase === 'drawing' && (last?.phase !== 'drawing' || last.game.turns !== state.game.turns)) playEffect('draw', data.effectsVolume)
        if (phase === 'choosing' && last?.phase !== 'choosing') playEffect('fall', data.effectsVolume)
        const second = phase === 'countdown' ? Math.ceil(state.remainingMs / 1000) : 0
        // Při povelech hlasem mikrofon poslouchá, tikání by ho rušilo.
        if (!data.commands && second >= 1 && second <= 3 && second !== lastSecond) playEffect('tick', data.effectsVolume)
        lastSecond = second
      }
      last = state
    },
    /** Fanfára před vyhlášením vítěze. Vrací, jak dlouho na ni počkat. */
    fanfare() {
      if (!data.effects) return 0
      playEffect('win', data.effectsVolume)
      return FANFARE_MS
    },
    stop: () => void setMusic(0),
  }
}

let previewEnd: ReturnType<typeof setTimeout> | undefined

/** Ukázka při nastavování hlasitosti. */
export function previewMusic(percent: number) {
  clearTimeout(previewEnd)
  void setMusic(loudness(percent))
  previewEnd = setTimeout(stopPreview, 4000)
}

export function stopPreview() {
  clearTimeout(previewEnd)
  void setMusic(0)
}

export const previewEffect = (percent: number) => playEffect('win', percent)
