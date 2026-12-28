/** Průběh hry v čase: ohlásit tah, počkat, losovat dál. O vzhledu nic neví. */
import { createGame, nextTurn, playerFell, type Game, type Move, type Random } from './engine'

/** Hlášení skončí (nebo vzdá pokus) samo. Vrací false, když tah nezazněl. */
export interface Announcer {
  turn(playerId: string, move: Move): Promise<boolean>
  start(): Promise<boolean>
  out(playerId: string): Promise<boolean>
  end(winnerId: string | null): Promise<boolean>
  stop(): void
}

export type Phase = 'announcing' | 'countdown' | 'paused' | 'choosing' | 'finished'

export interface RunnerState {
  game: Game
  phase: Phase
  remainingMs: number
  soundOk: boolean
}

const TICK_MS = 100

export class GameRunner {
  state: RunnerState
  private run = 0
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    playerIds: string[],
    private pauseMs: number,
    private announcer: Announcer,
    private onChange: (state: RunnerState) => void,
    private random: Random = Math.random,
  ) {
    this.state = {
      game: createGame(playerIds),
      phase: 'announcing',
      remainingMs: pauseMs,
      soundOk: true,
    }
  }

  async start() {
    const run = this.interrupt()
    this.set({ phase: 'announcing' })
    await this.announcer.start()
    if (run === this.run) this.next()
  }

  next() {
    if (this.state.phase === 'finished') return
    this.set({ game: nextTurn(this.state.game, this.random) })
    void this.announce()
  }

  /** Zopakuje aktuální tah a odpočet začne znovu. */
  repeat() {
    if (this.state.phase === 'finished') return
    if (this.state.game.current) void this.announce()
    else this.next()
  }

  pause() {
    this.halt('paused')
  }

  resume() {
    this.repeat()
  }

  chooseFallen() {
    this.halt('choosing')
  }

  async fell(playerId: string) {
    if (this.state.phase === 'finished') return
    const run = this.interrupt()
    const game = playerFell(this.state.game, playerId)
    if (game.finished) {
      this.set({ game, phase: 'finished' })
      await this.announcer.end(game.winnerId)
      return
    }
    this.set({ game, phase: 'announcing' })
    await this.announcer.out(playerId)
    if (run === this.run) this.next()
  }

  dispose() {
    this.interrupt()
  }

  private halt(phase: 'paused' | 'choosing') {
    if (this.state.phase === 'finished') return
    this.interrupt()
    this.set({ phase })
  }

  private async announce() {
    const run = this.interrupt()
    const { playerId, move } = this.state.game.current!
    this.set({ phase: 'announcing', remainingMs: this.pauseMs })
    const soundOk = await this.announcer.turn(playerId, move)
    if (run !== this.run) return
    // Pauza se počítá až od konce hlášení.
    this.set({ phase: 'countdown', soundOk })
    const end = Date.now() + this.pauseMs
    const tick = () => {
      const remainingMs = Math.max(0, end - Date.now())
      if (remainingMs === 0) return this.next()
      this.set({ remainingMs })
      this.timer = setTimeout(tick, TICK_MS)
    }
    this.timer = setTimeout(tick, TICK_MS)
  }

  /** Zruší rozběhnuté hlášení i odpočet. Starší běh pozná podle čísla, že už neplatí. */
  private interrupt() {
    clearTimeout(this.timer)
    this.announcer.stop()
    return ++this.run
  }

  private set(change: Partial<RunnerState>) {
    this.state = { ...this.state, ...change }
    this.onChange(this.state)
  }
}
