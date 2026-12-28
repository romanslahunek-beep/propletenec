/** Turnaj na zvolený počet výher. */
export interface Score {
  playerIds: string[]
  wins: Record<string, number>
}

const samePlayers = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join()

/** Rozehraný turnaj pokračuje jen se stejnými hráči a dokud ho někdo nevyhrál. */
export function currentScore(score: Score | null, playerIds: string[], target: number): Score {
  return score && samePlayers(score.playerIds, playerIds) && !champion(score, target)
    ? score
    : { playerIds, wins: {} }
}

export function addWin(score: Score, winnerId: string): Score {
  return { ...score, wins: { ...score.wins, [winnerId]: (score.wins[winnerId] ?? 0) + 1 } }
}

export function champion(score: Score, target: number): string | null {
  return score.playerIds.find((id) => (score.wins[id] ?? 0) >= target) ?? null
}

export function table(score: Score): { id: string; wins: number }[] {
  return score.playerIds.map((id) => ({ id, wins: score.wins[id] ?? 0 })).sort((a, b) => b.wins - a.wins)
}
