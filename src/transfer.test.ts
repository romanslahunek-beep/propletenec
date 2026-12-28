import jsQR from 'jsqr'
import qrcode from 'qrcode-generator'
import { expect, it } from 'vitest'
import { newPlayer, parse, type SavedData } from './storage'
import { decode, encode, LONGEST_QR, merge } from './transfer'

const URL = 'https://romanslahunek-beep.github.io/propletenec/'

function phone(names: string[], change: Partial<SavedData> = {}): SavedData {
  const data = parse(null)
  for (const name of names) data.players.push(newPlayer(name, data.players))
  return { ...data, selectedIds: data.players.slice(0, 2).map((p) => p.id), ...change }
}
const sender = phone(['Edgar', 'Kája', 'Tobík 🦖'], {
  pauseSeconds: 7, voice: 'M1', specials: ['air', 'task'], customTasks: ['Zapískej si.'], commands: true,
  records: [{ name: 'Edgar', ms: 1, turns: 1, date: '2026-12-28' }],
})

it('hráči a nastavení dojdou do prázdného telefonu', async () => {
  const change = merge(parse(null), (await decode(await encode(sender, URL)))!)
  const got = { ...parse(null), ...change }
  expect(got.players.map(({ name, color, avatar }) => ({ name, color, avatar }))).toEqual(
    sender.players.map(({ name, color, avatar }) => ({ name, color, avatar })),
  )
  expect(got.selectedIds).toEqual(got.players.slice(0, 2).map((p) => p.id))
  expect(got).toMatchObject({ pauseSeconds: 7, voice: 'M1', specials: ['air', 'task'], customTasks: ['Zapískej si.'] })
  // Rekordy a mikrofon patří jen tomu telefonu, kde vznikly.
  expect(got).toMatchObject({ commands: false, records: [] })
})

it('stejné jméno upraví, ostatní hráče a rekordy nechá', async () => {
  const receiver = phone(['Babička', 'edgar'], { customTasks: ['Zatleskej.'] })
  const change = merge(receiver, (await decode(await encode(sender, URL)))!)
  expect(change.players!.map((p) => p.name)).toEqual(['Babička', 'edgar', 'Kája', 'Tobík 🦖'])
  expect(change.players![1]).toMatchObject({ id: receiver.players[1]!.id, avatar: sender.players[0]!.avatar })
  expect(change.customTasks).toEqual(['Zatleskej.', 'Zapískej si.'])
  expect(change).not.toHaveProperty('records')
})

it('kód vezme i bez odkazu a s mezerami ze zprávy', async () => {
  const text = await encode(sender, URL)
  expect(await decode(text.split('#p=')[1]!)).not.toBeNull()
  expect(await decode(` ${text.slice(0, 80)}\n${text.slice(80)} `)).not.toBeNull()
})

it('cizí nebo useknutý kód odmítne', async () => {
  const text = await encode(sender, URL)
  for (const bad of ['', 'ahoj', 'https://example.com/', text.slice(0, -30), 'AAAA']) expect(await decode(bad)).toBeNull()
})

it('QR kód jde znovu přečíst i se šesti hráči a vším zapnutým', async () => {
  const full = phone(['Edgar', 'Kája', 'Tobík', 'Babička Jarmila', 'Děda', 'Kryštof'], {
    specials: ['air', 'joker', 'task', 'swap', 'vanish'], quips: true, music: true, effects: true, tournament: true, speedUp: true,
    customTasks: ['Zapískej si oblíbenou písničku.', 'Zatleskej očima.', 'Řekni něco hezkého babičce.'],
  })
  const text = await encode(full, URL)
  expect(text.length).toBeLessThanOrEqual(LONGEST_QR)
  const qr = qrcode(0, 'L')
  qr.addData(text)
  qr.make()
  const scale = 5
  const size = (qr.getModuleCount() + 8) * scale
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [row, column] = [Math.floor(y / scale) - 4, Math.floor(x / scale) - 4]
    const inside = row >= 0 && column >= 0 && row < qr.getModuleCount() && column < qr.getModuleCount()
    if (inside && qr.isDark(row, column)) pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3)
  }
  expect(jsQR(pixels, size, size)?.data).toBe(text)
})
