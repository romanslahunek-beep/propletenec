import { unlock } from '../audio/voice'
import { activePlayers, COLORS, type Turn } from '../game/engine'
import { formatTime } from '../game/records'
import type { GameRunner, RunnerState } from '../game/runner'
import { COLOR_NAME } from '../labels'
import type { Player } from '../storage'
import { keepAwake } from '../wakeLock'
import { BackButton } from './BackButton'
import { Shape } from './Shape'
import { PlayerName, TurnFace } from './TurnFace'

interface Props {
  state: RunnerState
  players: Player[]
  runner: GameRunner
  customTasks: string[]
  /** Sólo výzva ukazuje běžící čas. */
  timed: boolean
  leaving: boolean
  onBack(): void
  onQuit(): void
}

export function GameScreen({ state, players, runner, customTasks, timed, leaving, onBack, onQuit }: Props) {
  const { game, phase, remainingMs, countdownMs, playedMs, soundOk } = state
  const current = game.current
  const player = players.find((p) => p.id === current?.playerId)

  /** Každé ťuknutí při hře zároveň obnoví zvuk a ochranu displeje. */
  const tap = (action: () => void) => () => {
    unlock()
    keepAwake()
    action()
  }

  if (leaving) {
    return (
      <div className="page results">
        <BackButton onClick={onBack} />
        <main className="scroll">
          <h1>Ukončit hru?</h1>
          <p>Hra je pozastavená.</p>
        </main>
        <footer className="dock">
          <button className="primary" onClick={tap(() => { onBack(); runner.resume() })}>Hrát dál</button>
          <button className="secondary" onClick={onQuit}>Ukončit hru</button>
        </footer>
      </div>
    )
  }

  if (phase === 'choosing') {
    return (
      <div className="page">
        <main className="scroll">
          <BackButton onClick={tap(onBack)} />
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
  const drawing = phase === 'drawing'
  const turn = current?.turn
  const look = !turn ? 'none' : drawing ? 'drawing' : turn.kind === 'move' ? turn.color : turn.kind
  return (
    <div className={`game ${look}`}>
      {/* Nový klíč spustí rozlití barvy při každém tahu znovu. */}
      <div className="flood" key={`${game.turns}-${look}`} />
      <div className="top">
        <BackButton onClick={onBack} />
        {timed && <p className="badge">{formatTime(playedMs)}</p>}
        {game.vanished && turn?.kind !== 'vanish' && (
          <p className="badge">Bez {COLOR_NAME[game.vanished.color][1]}, zbývá tahů: {game.vanished.turnsLeft}</p>
        )}
      </div>

      <div className="turn">
        {player && <PlayerName player={player} />}
        {!turn ? (
          <p className="limb">Hra začíná</p>
        ) : drawing ? (
          <Reel turn={turn} />
        ) : (
          <TurnFace turn={turn} players={players} customTasks={customTasks} />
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
            <div className="bar"><i style={{ transform: `scaleX(${remainingMs / countdownMs})` }} /></div>
          </>
        ) : (
          <p>{drawing ? 'Losuje se' : 'Poslouchejte'}</p>
        )}
      </div>

      <div className="controls">
        {paused ? (
          <button onClick={tap(() => runner.resume())}>Pokračovat</button>
        ) : (
          <button onClick={() => runner.pause()}>Pauza</button>
        )}
        <button onClick={tap(() => runner.next())}>Další tah</button>
        {/* V pauze by Zopakovat dělalo totéž co Pokračovat. */}
        {paused ? (
          <button onClick={onQuit}>Ukončit hru</button>
        ) : (
          <button onClick={tap(() => runner.repeat())}>Zopakovat</button>
        )}
        <button className="fell" disabled={!current} onClick={tap(() => runner.chooseFallen())}>Hráč spadl</button>
      </div>
    </div>
  )
}

/** Losování: tvary projedou jako na válci automatu a zastaví na vylosované barvě. */
function Reel({ turn }: { turn: Turn }) {
  const target = 'color' in turn ? COLORS.indexOf(turn.color) : 0
  return (
    <div className="reel">
      <div>
        {Array.from({ length: 9 }, (_, i) => {
          const color = COLORS[(target + i) % COLORS.length]!
          return <span key={i} className={color}><Shape color={color} /></span>
        })}
      </div>
    </div>
  )
}
