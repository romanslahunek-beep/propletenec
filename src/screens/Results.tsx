import type { Game } from '../game/engine'
import { formatTime } from '../game/records'
import { champion, table, type Score } from '../game/tournament'
import type { Player } from '../storage'
import { useTexts } from '../texts'
import { BackButton } from './BackButton'
import { Confetti } from './Confetti'

/** Co hra znamenala pro zapnutý režim. */
export type Outcome =
  | { mode: 'solo'; best: boolean }
  | { mode: 'tournament'; score: Score; target: number }

interface Props {
  game: Game
  playedMs: number
  players: Player[]
  outcome: Outcome | null
  onAgain(): void
  onHome(): void
}

export function Results({ game, playedMs, players, outcome, onAgain, onHome }: Props) {
  const t = useTexts()
  const solo = outcome?.mode === 'solo' ? outcome : null
  const tournament = outcome?.mode === 'tournament' ? outcome : null
  const winner = players.find((p) => p.id === game.winnerId)
  const over = tournament !== null && champion(tournament.score, tournament.target) !== null

  return (
    <div className={`page results ${winner || solo?.best ? 'won' : ''}`} style={{ '--player': winner?.color ?? players[0]!.color } as React.CSSProperties}>
      {(winner || solo?.best) && <Confetti />}
      <BackButton onClick={onHome} />
      <main className="scroll">
        <div className="big-avatar">{(winner ?? players[0]!).avatar}</div>
        <h1>
          {winner ? <><small>{over ? t.tournamentWinner : t.winner}</small> {winner.name}!</> : solo?.best ? t.newRecord : t.gameOver}
        </h1>
        <p>{solo ? t.soloResult(formatTime(playedMs), game.turns) : t.turnCount(game.turns)}</p>
        {tournament && (
          <ol className="ranking">
            {table(tournament.score).map(({ id, wins }) => {
              const p = players.find((x) => x.id === id)!
              return (
                <li key={id}>
                  <b>{p.avatar}</b>
                  <span><strong>{p.name}</strong></span>
                  <output>{t.winsOf(wins, tournament.target)}</output>
                </li>
              )
            })}
          </ol>
        )}
      </main>
      <footer className="dock">
        <button className="primary" onClick={onAgain}>{over ? t.newTournament : tournament ? t.nextRound : t.again}</button>
        <button className="secondary" onClick={onHome}>{t.changePlayers}</button>
      </footer>
    </div>
  )
}
