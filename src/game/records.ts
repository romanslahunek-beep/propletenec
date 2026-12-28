/** Rekordy sólo výzvy. */
export interface SoloRecord {
  name: string
  ms: number
  turns: number
  /** Datum ve tvaru 2026-12-28. */
  date: string
}

const KEPT = 10

/** Seřazeno od nejdelšího času, při shodě rozhodne víc tahů. */
export function addRecord(records: SoloRecord[], result: SoloRecord): { records: SoloRecord[]; best: boolean } {
  const all = [...records, result].sort((a, b) => b.ms - a.ms || b.turns - a.turns)
  return { records: all.slice(0, KEPT), best: all[0] === result }
}

export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
