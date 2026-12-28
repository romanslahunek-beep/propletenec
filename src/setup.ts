/** Přeloží uložené nastavení na pravidla jedné hry a vyřeší, co se navzájem vylučuje. */
import type { Rules } from './game/engine'
import type { Pace } from './game/runner'
import tasks from './game/tasks.json'
import { FREQUENCY, type SavedData } from './storage'

/** Přibalené úkoly vhodné i pro malé děti, čísla podle tasks.json. */
const KIDS_TASKS = [0, 3, 4, 5, 6, 10, 11, 14, 16, 17, 18, 19, 20, 22, 24, 28, 29, 31, 33, 36, 37, 38, 39, 40, 41]
const KIDS_PAUSE = 1.5

export interface Setup {
  rules: Rules
  pace: Pace
  mode: 'solo' | 'tournament' | null
}

export function gameSetup(data: SavedData): Setup {
  const { kids, speedUp, selectedIds } = data
  const bundled = kids ? KIDS_TASKS : tasks.map((_, i) => i)
  const alone = selectedIds.length === 1
  return {
    rules: {
      // Výměna míst je pro malé děti moc náročná.
      specials: data.specials.filter((s) => !(kids && s === 'swap')),
      chance: FREQUENCY[data.frequency],
      tasks: [...bundled, ...data.customTasks.map((_, i) => tasks.length + i)],
      kids,
    },
    pace: {
      pauseMs: data.pauseSeconds * 1000 * (kids ? KIDS_PAUSE : 1),
      minPauseMs: speedUp && !kids ? data.minPauseSeconds * 1000 : null,
    },
    mode: alone ? (data.soloChallenge ? 'solo' : null) : data.tournament ? 'tournament' : null,
  }
}
