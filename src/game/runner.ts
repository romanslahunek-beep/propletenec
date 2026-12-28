/** Průběh hry v čase: ohlásit tah, počkat, losovat dál. O vzhledu nic neví. */
import { BASIC_RULES, createGame, nextTurn, playerFell, type Game, type Random, type Rules, type Turn } from './engine'

/** Hlášení skončí (nebo vzdá pokus) samo. Vrací false, když tah nezazněl. */
export interface Announcer {
  name(playerId: string): Promise<boolean>
  turn(turn: Turn): Promise<boolean>
  start(): Promise<boolean>
  out(playerId: string): Promise<boolean>
  end(winnerId: string | null): Promise<boolean>
  stop(): void
}

/** drawing: říká se jméno a losuje se, tah ještě není vidět. */
export type Phase = 'drawing' | 'announcing' | 'countdown' | 'paused' | 'choosing' | 'finished'

export interface RunnerState {
  game: Game
  phase: Phase
  remainingMs: number
  /** Celá délka odpočtu tohoto tahu. */
  countdownMs: number
  /** Čistý čas hry bez pauz. */
  playedMs: number
  soundOk: boolean
}

const TICK_MS = 100
export const DRAW_MS = 1100
/** Mizející barvu stačí vzít na vědomí, nikdo se nehýbe. */
export const VANISH_PAUSE_MS = 3000

export interface Pace {
  pauseMs: number
  /** Zrychlování: pauza se každým tahem zkrátí o 4 % až sem. Null znamená stálou pauzu. */
  minPauseMs: number | null
}

export function pauseAt({ pauseMs, minPauseMs }: Pace, turns: number): number {
  if (minPauseMs === null) return pauseMs
  return Math.max(Math.min(minPauseMs, pauseMs), Math.round(pauseMs * 0.96 ** Math.max(0, turns - 1)))
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export class GameRunner {
  state: RunnerState
  private run = 0
  private playedBefore = 0
  private playingSince: number | null = null
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(
    playerIds: string[],
    private pace: Pace,
    private announcer: Announcer,
    private onChange: (state: RunnerState) => void,
    rules: Rules = BASIC_RULES,
    private random: Random = Math.random,
  ) {
    this.state = {
      game: createGame(playerIds, rules),
      phase: 'announcing',
      remainingMs: pace.pauseMs,
      countdownMs: pace.pauseMs,
      playedMs: 0,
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
    void this.announce(true)
  }

  /** Zopakuje aktuální tah a odpočet začne znovu. */
  repeat() {
    if (this.state.phase === 'finished') return
    if (this.state.game.current) void this.announce(false)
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

  private countdownFor(turn: Turn) {
    if (turn.kind === 'vanish') return VANISH_PAUSE_MS
    // Při výměně se hýbou dva hráči najednou.
    const pauseMs = pauseAt(this.pace, this.state.game.turns)
    return turn.kind === 'swap' ? pauseMs * 2 : pauseMs
  }

  private async announce(draw: boolean) {
    const run = this.interrupt()
    const { playerId, turn } = this.state.game.current!
    const countdownMs = this.countdownFor(turn)
    if (playerId) {
      this.set({ phase: draw ? 'drawing' : 'announcing', remainingMs: countdownMs, countdownMs })
      await Promise.all([this.announcer.name(playerId), draw && wait(DRAW_MS)])
      if (run !== this.run) return
    }
    this.set({ phase: 'announcing', remainingMs: countdownMs, countdownMs })
    const soundOk = await this.announcer.turn(turn)
    if (run !== this.run) return
    // Pauza se počítá až od konce hlášení.
    this.set({ phase: 'countdown', soundOk })
    const end = Date.now() + countdownMs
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
    const phase = change.phase ?? this.state.phase
    const stopped = phase === 'paused' || phase === 'choosing' || phase === 'finished'
    const now = Date.now()
    if (!stopped) this.playingSince ??= now
    const playedMs = this.playedBefore + (this.playingSince === null ? 0 : now - this.playingSince)
    if (stopped) {
      this.playedBefore = playedMs
      this.playingSince = null
    }
    this.state = { ...this.state, ...change, playedMs }
    this.onChange(this.state)
  }
}
