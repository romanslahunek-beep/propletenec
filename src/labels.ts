import type { Color, Limb } from './game/engine'

export const LIMB_TEXT: Record<Limb, [string, string]> = {
  lh: ['levá', 'ruka'],
  rh: ['pravá', 'ruka'],
  lf: ['levá', 'noha'],
  rf: ['pravá', 'noha'],
}
export const COLOR_TEXT: Record<Color, string> = {
  red: 'červená',
  blue: 'modrá',
  yellow: 'žlutá',
  green: 'zelená',
}
