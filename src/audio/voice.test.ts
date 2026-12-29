import { beforeEach, expect, it, vi } from 'vitest'

/** Prohlížeč, ve kterém Web Audio selže a zahraje až náhradní přehrávač. */
let visibility: () => void
const page = { visibilityState: 'visible', addEventListener: (_: string, f: () => void) => (visibility = f) }
class Player {
  onended: (() => void) | null = null
  play() {
    setTimeout(() => this.onended?.())
    return Promise.resolve()
  }
  pause() {}
}
class BrokenContext {
  state = 'running'
  currentTime = 0
  resume = () => Promise.resolve()
  close = () => Promise.resolve()
  createBufferSource() {
    throw new Error('zadrhnutí')
  }
}

beforeEach(() => {
  vi.resetModules()
  page.visibilityState = 'visible'
  vi.stubGlobal('window', {})
  vi.stubGlobal('document', page)
  vi.stubGlobal('Audio', Player)
  vi.stubGlobal('AudioContext', BrokenContext)
  vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => ({ duration: 0.01 }) })
  vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }))
})

it('zadrhnutá nahrávka zahraje náhradně a povely hlasem nevypne', async () => {
  const voice = await import('./voice')
  const { parse } = await import('../storage')
  await voice.loadClips(parse(null))
  voice.unlock()
  expect(await voice.playClip('start')).toBe(true)
  expect(voice.needsTap()).toBe(false)
})

it('po skrytí appky čeká na ťuknutí', async () => {
  const voice = await import('./voice')
  voice.unlock()
  page.visibilityState = 'hidden'
  visibility()
  page.visibilityState = 'visible'
  visibility()
  expect(voice.needsTap()).toBe(true)
  voice.unlock()
  expect(voice.needsTap()).toBe(false)
})

it('hlášky mají rozestup a neopakují se ani po zavření appky', async () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const heard = () => (JSON.parse(store.get('propletenec-quips') ?? '{}').turn ?? []) as number[]
  for (const total of [2, 4]) {
    vi.resetModules()
    const voice = await import('./voice')
    const { parse } = await import('../storage')
    const data = parse('{"quips":true}')
    await voice.loadClips(data)
    voice.unlock()
    const announcer = voice.createAnnouncer([], data, { special: () => null, fanfare: () => 0 })
    // I při nejčastějším losování zazní hláška nejdřív po čtyřech tichých tazích.
    for (let i = 0; i < 10; i++) await announcer.turn({ kind: 'move', limb: 'lh', color: 'red' })
    expect(heard()).toHaveLength(total)
    expect(new Set(heard()).size).toBe(total)
  }
  vi.restoreAllMocks()
})
