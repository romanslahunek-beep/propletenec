import type { Game } from '../game/engine'
import type { Player } from '../storage'
import { BackButton } from './BackButton'
import { Confetti } from './Confetti'

interface Props {
  game: Game
  players: Player[]
  onAgain(): void
  onHome(): void
}

export function Results({ game, players, onAgain, onHome }: Props) {
  const winner = players.find((p) => p.id === game.winnerId)
  return (
    <div className={`page results ${winner ? 'won' : ''}`} style={{ '--player': winner?.color } as React.CSSProperties}>
      {winner && <Confetti />}
      <BackButton onClick={onHome} />
      <main className="scroll">
        <div className="big-avatar">{(winner ?? players[0]!).avatar}</div>
        <h1>{winner ? <><small>Vyhrává</small> {winner.name}!</> : 'Konec hry!'}</h1>
        <p>Počet tahů: {game.turns}</p>
      </main>
      <footer className="dock">
        <button className="primary" onClick={onAgain}>Hrát znovu</button>
        <button className="secondary" onClick={onHome}>Změnit hráče</button>
      </footer>
    </div>
  )
}
