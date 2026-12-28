/** Přenos hráčů a nastavení do druhého telefonu jedním kódem, bez serveru. */
import { MAX_PLAYERS } from './game/engine'
import { AVATARS, NAME_LENGTH, newPlayer, parse, PLAYER_COLORS, type SavedData } from './storage'

/** Povely hlasem chybí schválně: každý telefon si musí mikrofon povolit sám. */
const SETTINGS = [
  'pauseSeconds', 'lang', 'voice', 'specials', 'frequency', 'customTasks', 'quips', 'music', 'musicVolume', 'effects',
  'effectsVolume', 'speedUp', 'minPauseSeconds', 'kids', 'soloChallenge', 'tournament', 'tournamentWins',
] as const
type Settings = Pick<SavedData, (typeof SETTINGS)[number]>

export interface Incoming {
  players: { name: string; color: string; avatar: string; selected: boolean }[]
  settings: Settings
}

const MARK = '#p='
const LONGEST_CODE = 50_000
/** Delší kód by byl na displeji moc hustý na naskenování. */
export const LONGEST_QR = 1000

const pipe = (bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) =>
  new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer().then((b) => new Uint8Array(b))

const settingsOf = (data: SavedData) => Object.fromEntries(SETTINGS.map((k) => [k, data[k]])) as Settings

/** Odkaz na appku s daty za křížkem. Tu část prohlížeč nikam neposílá. */
export async function encode(data: SavedData, appUrl: string): Promise<string> {
  const defaults = parse(null)
  const changed = Object.entries(settingsOf(data)).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(defaults[k as keyof Settings]))
  const content = {
    p: data.players.map((p) => [p.name, p.color, p.avatar, data.selectedIds.includes(p.id) ? 1 : 0]),
    s: Object.fromEntries(changed),
  }
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(content)), new CompressionStream('deflate-raw'))
  const base64 = btoa(Array.from(packed, (b) => String.fromCharCode(b)).join(''))
  return appUrl + MARK + base64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** Přečte kód nebo celý odkaz. Cizí a poškozený text vrátí jako null. */
export async function decode(text: string): Promise<Incoming | null> {
  const code = text.replace(/\s/g, '').split(MARK).at(-1)!
  if (!/^[\w-]+$/.test(code) || code.length > LONGEST_CODE) return null
  try {
    const packed = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
    const content = JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream('deflate-raw'))))
    if (!Array.isArray(content.p)) return null
    const players = (content.p as unknown[][]).flatMap(([name, color, avatar, selected]) =>
      typeof name === 'string' && name.trim() && PLAYER_COLORS.includes(color as string) && AVATARS.includes(avatar as string)
        ? [{ name: name.trim().slice(0, NAME_LENGTH), color: color as string, avatar: avatar as string, selected: selected === 1 }]
        : [],
    )
    // Stejná kontrola jako u dat uložených v telefonu.
    return { players, settings: settingsOf(parse(JSON.stringify(content.s ?? {}))) }
  } catch {
    return null
  }
}

/** Hráče se stejným jménem upraví, nové přidá, ostatní nechá být. Rekordů se nedotkne. */
export function merge(data: SavedData, { players: incoming, settings }: Incoming): Partial<SavedData> {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const players = [...data.players]
  const selectedIds: string[] = []
  for (const { name, color, avatar, selected } of incoming) {
    const at = players.findIndex((p) => same(p.name, name))
    const player = { ...(players[at] ?? newPlayer(name, players)), color, avatar }
    if (at >= 0) players[at] = player
    else players.push(player)
    if (selected) selectedIds.push(player.id)
  }
  return {
    ...settings,
    players,
    selectedIds: selectedIds.length > 0 ? selectedIds.slice(0, MAX_PLAYERS) : data.selectedIds,
    customTasks: [...new Set([...data.customTasks, ...settings.customTasks])],
    ...(settings.music && { commands: false }),
  }
}
