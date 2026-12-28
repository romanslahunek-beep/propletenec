import { unlock } from '../audio/voice'
import { activePlayers } from '../game/engine'
import type { GameRunner, RunnerState } from '../game/runner'
import { COLOR_TEXT, LIMB_TEXT } from '../labels'
import type { Player } from '../storage'
import { keepAwake } from '../wakeLock'
import { Shape } from './Shape'

interface Props {
  state: RunnerState
  players: Player[]
  runner: GameRunner
  pauseMs: number
  onQuit(): void
}

export function GameScreen({ state, players, runner, pauseMs, onQuit }: Props) {
  const { game, phase, remainingMs, soundOk } = state
  const current = game.current
  const player = players.find((p) => p.id === current?.playerId)

  /** Každé ťuknutí při hře zároveň obnoví zvuk a ochranu displeje. */
  const tap = (action: () => void) => () => {
    unlock()
    keepAwake()
    action()
  }

  if (phase === 'choosing') {
    return (
      <div className="page overlay">
        <main className="scroll">
          <h1>Kdo spadl?</h1>
          <div className="fallen">
            {activePlayers(game).map((id) => {
              const p = players.find((x) => x.id === id)!
              return (
                <button key={id} style={{ background: p.color }} onClick={tap(() => void runner.fell(id))}>
                  <span>{p.avatar}</span> {p.name}
                </button>
              )
            })}
          </div>
        </main>
        <footer className="dock">
          <button className="secondary" onClick={tap(() => runner.resume())}>Nikdo, hrajeme dál</button>
        </footer>
      </div>
    )
  }

  const paused = phase === 'paused'
  return (
    <div className={`game ${current?.move.color ?? 'none'}`}>
      <div className="turn">
        {current && player ? (
          <>
            <p className="who" style={{ '--chars': Math.max(6, player.name.length) } as React.CSSProperties}>
              {player.avatar} {player.name}
            </p>
            <p className="limb">
              <span>{LIMB_TEXT[current.move.limb][0]}</span> <span>{LIMB_TEXT[current.move.limb][1]}</span>
            </p>
            <p className="color">
              <span>na <Shape color={current.move.color} /></span> <span>{COLOR_TEXT[current.move.color]}</span>
            </p>
          </>
        ) : (
          <p className="limb">Hra začíná</p>
        )}
      </div>

      <div className="status">
        {!soundOk ? (
          <button className="alert" onClick={tap(() => runner.repeat())}>Zvuk vypadl. Ťukni pro obnovení.</button>
        ) : paused ? (
          <p>Pauza</p>
        ) : phase === 'countdown' ? (
          <>
            <p>{Math.ceil(remainingMs / 1000)}</p>
            <div className="bar"><i style={{ transform: `scaleX(${remainingMs / pauseMs})` }} /></div>
          </>
        ) : (
          <p>Poslouchejte</p>
        )}
      </div>

      <div className="controls">
        {paused ? (
          <button className="wide" onClick={tap(() => runner.resume())}>Pokračovat</button>
        ) : (
          <button className="wide" onClick={() => runner.pause()}>Pauza</button>
        )}
        <button onClick={tap(() => runner.next())}>Další tah</button>
        {/* V pauze by Zopakovat dělalo totéž co Pokračovat. */}
        {paused ? (
          <button onClick={onQuit}>Ukončit hru</button>
        ) : (
          <button onClick={tap(() => runner.repeat())}>Zopakovat</button>
        )}
        <button className="wide fell" disabled={!current} onClick={tap(() => runner.chooseFallen())}>Hráč spadl</button>
      </div>
    </div>
  )
}
