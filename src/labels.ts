import type { Color, Limb } from './game/engine'

export const LIMB_TEXT: Record<Limb, [string, string]> = {
  lh: ['levá', 'ruka'],
  rh: ['pravá', 'ruka'],
  lf: ['levá', 'noha'],
  rf: ['pravá', 'noha'],
}
/** Čte se s předložkou: „na červenou“. */
export const COLOR_TEXT: Record<Color, string> = {
  red: 'červenou',
  blue: 'modrou',
  yellow: 'žlutou',
  green: 'zelenou',
}
/** „Modrá mizí“ a „bez modré“. */
export const COLOR_NAME: Record<Color, [string, string]> = {
  red: ['červená', 'červené'],
  blue: ['modrá', 'modré'],
  yellow: ['žlutá', 'žluté'],
  green: ['zelená', 'zelené'],
}
