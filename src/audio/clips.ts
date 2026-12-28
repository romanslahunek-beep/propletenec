/** Které nahrávky appka potřebuje. Vyrábí je scripts/make_voice.py pod stejnými názvy. */
import { COLORS, LIMBS, type Special } from '../game/engine'
import tasks from '../game/tasks.json'
import type { Lang } from '../texts'
import { nameSlug } from './names'
import quips from './quips.json'
import type { VoiceId } from './voices'

/** Jména jsou nahraná jen jednou, stejný hlas je řekne i v anglické hře. */
export const audioUrl = (lang: Lang, voice: VoiceId, id: string) =>
  `./audio/${id.startsWith('names/') ? 'cs' : lang}/${voice}/${id}.mp3`

/** Nahrávky potřebné v každé hře. */
export const CLIPS = [
  ...LIMBS.flatMap((l) => COLORS.map((c) => `${l}-${c}`)),
  ...[1, 2, 3, 4, 5, 6].map((i) => `player-${i}`),
  'start',
  'out',
  'winner',
  'solo-end',
  'test',
  'listen',
  'tournament',
  'record',
]

/** Nahrávky navíc: jména hráčů a zapnuté volitelné funkce. */
export function extraClips(playerNames: string[], specials: Special[], withQuips: boolean): string[] {
  const names = playerNames.map(nameSlug).filter((s) => s !== null)
  const bySpecial = {
    air: LIMBS.map((l) => `${l}-air`),
    joker: LIMBS.map((l) => `${l}-joker`),
    vanish: COLORS.map((c) => `vanish-${c}`),
    swap: ['swap', 'and'],
    task: [...tasks.map((_, i) => `tasks/${i}`), 'custom'],
  }
  return [
    ...new Set(names.map((s) => `names/${s}`)),
    ...specials.flatMap((s) => bySpecial[s]),
    ...(withQuips ? Object.entries(quips).flatMap(([kind, list]) => list.map((_, i) => `quips/${kind}-${i}`)) : []),
  ]
}
