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
