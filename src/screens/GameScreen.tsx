import type { Hearing } from '../audio/commands'
import { unlock } from '../audio/voice'
import { activePlayers, COLORS, type Turn } from '../game/engine'
import { formatTime } from '../game/records'
import type { GameRunner, RunnerState } from '../game/runner'
import type { Player } from '../storage'
import { useTexts } from '../texts'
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
  /** Null, když jsou povely hlasem vypnuté. */
  hearing: Hearing | null
  /** Co telefon právě zaslechl. */
  heard: string
  onBack(): void
  onQuit(): void
}

export function GameScreen({ state, players, runner, customTasks, timed, leaving, hearing, heard, onBack, onQuit }: Props) {
  const t = useTexts()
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
          <h1>{t.quitQuestion}</h1>
          <p>{t.isPaused}</p>
        </main>
        <footer className="dock">
          <button className="primary" onClick={tap(() => { onBack(); runner.resume() })}>{t.keepPlaying}</button>
          <button className="secondary" onClick={onQuit}>{t.quit}</button>
        </footer>
      </div>
    )
  }

  if (phase === 'choosing') {
    return (
      <div className="page">
        <main className="scroll">
          <BackButton onClick={tap(onBack)} />
          <h1>{t.whoFell}</h1>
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
          <button className="secondary" onClick={tap(() => runner.resume())}>{t.nobody}</button>
        </footer>
      </div>
    )
  }

  const paused = phase === 'paused'
  const drawing = phase === 'drawing'
  const turn = current?.turn
  const look = !turn ? 'none' : drawing ? 'drawing' : turn.kind === 'move' ? turn.color : turn.kind
  const ear = hearing === 'on' && (
    <svg className="ear" viewBox="0 0 24 24" role="img" aria-label={t.listening}>
      <rect x="8" y="2" width="8" height="13" rx="4" /><path d="M4 11a8 8 0 0 0 16 0M12 19v4" />
    </svg>
  )
  return (
    <div className={`game ${look}`}>
      {/* Nový klíč spustí rozlití barvy při každém tahu znovu. */}
      <div className="flood" key={`${game.turns}-${look}`} />
      <div className="top">
        <BackButton onClick={onBack} />
        {timed && <p className="badge">{formatTime(playedMs)}</p>}
        {hearing === 'failed' && <p className="badge">{t.commandsStopped}</p>}
        {game.vanished && turn?.kind !== 'vanish' && (
          <p className="badge">{t.without(game.vanished.color, game.vanished.turnsLeft)}</p>
        )}
      </div>

      <div className="turn">
        {player && <PlayerName player={player} />}
        {!turn ? (
          <p className="limb">{t.gameStarts}</p>
        ) : drawing ? (
          <Reel turn={turn} />
        ) : (
          <TurnFace turn={turn} players={players} customTasks={customTasks} />
        )}
      </div>

      <div className={`status ${hearing ? 'talk' : ''}`}>
        {!soundOk ? (
          <button className="alert" onClick={tap(() => runner.repeat())}>{t.soundLost}</button>
        ) : paused ? (
          <p>{ear}{t.paused}</p>
        ) : phase === 'countdown' ? (
          <>
            <p>{ear}{Math.ceil(remainingMs / 1000)}</p>
            <div className="bar"><i style={{ transform: `scaleX(${remainingMs / countdownMs})` }} /></div>
          </>
        ) : (
          <p>{drawing ? t.drawing : t.listen}</p>
        )}
        {hearing && hearing !== 'failed' && (
          <small>{hearing === 'off' ? t.notListening : heard ? t.heardNow(heard) : paused ? t.sayPaused : t.sayPlaying}</small>
        )}
      </div>

      <div className="controls">
        {paused ? (
          <button onClick={tap(() => runner.resume())}>{t.resume}</button>
        ) : (
          <button onClick={() => runner.pause()}>{t.pause}</button>
        )}
        <button onClick={tap(() => runner.next())}>{t.next}</button>
        {/* V pauze by Zopakovat dělalo totéž co Pokračovat. */}
        {paused ? (
          <button onClick={onQuit}>{t.quit}</button>
        ) : (
          <button onClick={tap(() => runner.repeat())}>{t.repeat}</button>
        )}
        <button className="fell" disabled={!current} onClick={tap(() => runner.chooseFallen())}>{t.fell}</button>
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
