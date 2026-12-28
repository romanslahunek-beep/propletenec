import { useEffect, useRef, useState } from 'react'
import { Ears, type Command, type Hearing } from './audio/commands'
import { createSoundtrack, stopPreview } from './audio/music'
import { createAnnouncer, loadClips, unlock } from './audio/voice'
import { GameRunner, type RunnerState } from './game/runner'
import { addRecord } from './game/records'
import { addWin, champion, currentScore } from './game/tournament'
import { Diagnostics } from './screens/Diagnostics'
import { GameScreen } from './screens/GameScreen'
import { GameSettings } from './screens/GameSettings'
import { Home } from './screens/Home'
import { PlayerEditor } from './screens/PlayerEditor'
import { Records } from './screens/Records'
import { Results, type Outcome } from './screens/Results'
import { Install } from './screens/Install'
import { Transfer } from './screens/Transfer'
import { setIdle, storeVoice } from './offline'
import { gameSetup, type Setup } from './setup'
import { load, save, type Player, type SavedData } from './storage'
import { LangContext } from './texts'
import { allowSleep, keepAwake } from './wakeLock'

type Screen = 'home' | 'game' | 'diagnostics' | 'settings' | 'records' | 'transfer' | 'install'

/** Hráči poslaní odkazem z druhého telefonu. Z adresy zmizí, aby se nenabízeli znovu. */
const link = location.hash.startsWith('#p=') ? location.href : null
if (link) history.replaceState(null, '', location.pathname)

export function App() {
  const [data, setData] = useState(load)
  useEffect(() => void (document.documentElement.lang = data.lang), [data.lang])
  return (
    <LangContext value={data.lang}>
      <Screens data={data} setData={setData} />
    </LangContext>
  )
}

function Screens({ data, setData }: { data: SavedData; setData(data: SavedData): void }) {
  const [saved, setSaved] = useState(true)
  const [screen, setScreen] = useState<Screen>(link ? 'transfer' : 'home')
  const [received, setReceived] = useState(link)
  const [editing, setEditing] = useState<Player | null>(null)
  const [clipsReady, setClipsReady] = useState<boolean | null>(null)
  const [game, setGame] = useState<RunnerState | null>(null)
  const [mode, setMode] = useState<Setup['mode']>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [playing, setPlaying] = useState<Player[]>([])
  const [hearing, setHearing] = useState<Hearing | null>(null)
  const [heard, setHeard] = useState('')
  const runner = useRef<GameRunner | null>(null)
  const ears = useRef<Ears | null>(null)
  const soundtrack = useRef<ReturnType<typeof createSoundtrack> | null>(null)

  const latestLoad = useRef(0)
  const loadSounds = async (wanted: SavedData = data) => {
    const load = ++latestLoad.current
    setClipsReady(null)
    const ok = await loadClips(wanted)
    if (load === latestLoad.current) setClipsReady(ok)
    return ok
  }
  // Nové jméno, hlas nebo zapnutá funkce si načte své nahrávky.
  const needs = JSON.stringify([data.players.map((p) => p.name), data.lang, data.voice, data.specials, data.quips])
  useEffect(() => void loadSounds(), [needs])
  // Až je hra připravená, dostáhne se zbytek hlasu pro hraní bez internetu.
  useEffect(() => {
    if (clipsReady) void storeVoice(data.lang, data.voice)
  }, [clipsReady, data.lang, data.voice])

  // Skrytá appka nehraje. Pokračuje se ťuknutím, které zároveň obnoví zvuk.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return
      stopPreview()
      ears.current?.stop()
      const phase = runner.current?.state.phase
      if (phase === 'drawing' || phase === 'announcing' || phase === 'countdown') runner.current!.pause()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const latest = useRef(data)
  const update = (change: Partial<SavedData>) => {
    // Přes ref, protože konec hry se ozve až dlouho po vykreslení, ze kterého hra vyšla.
    const next = { ...latest.current, ...change }
    latest.current = next
    setData(next)
    setSaved(save(next))
  }

  /** Zapíše výsledek do turnaje nebo rekordů. */
  const settle = ({ game, playedMs }: RunnerState, mode: Setup['mode'], players: Player[]): Outcome | null => {
    const saved = latest.current
    if (mode === 'tournament') {
      const target = saved.tournamentWins
      const score = addWin(currentScore(saved.score, game.order, target), game.winnerId!)
      update({ score })
      return { mode, score, target }
    }
    if (mode === 'solo') {
      const result = { name: players[0]!.name, ms: playedMs, turns: game.turns, date: new Date().toISOString().slice(0, 10) }
      const { records, best } = addRecord(saved.records, result)
      update({ records })
      return { mode, best }
    }
    return null
  }

  const startGame = () => {
    unlock()
    keepAwake()
    if (!data.helpSeen) update({ helpSeen: true })
    const players = data.selectedIds.map((id) => data.players.find((p) => p.id === id)!)
    const setup = gameSetup(data)
    let result: Outcome | null = null
    runner.current?.dispose()
    ears.current?.stop()
    const sounds = createSoundtrack(data)
    const obey = (command: Command) => {
      if (command === 'next') r.next()
      else if (command === 'repeat') r.repeat()
      else if (command === 'pause') r.pause()
      else if (command === 'resume') r.resume()
      else r.chooseFallen()
    }
    const listener = data.commands ? new Ears(data.lang, obey, setHearing, setHeard) : null
    const r = new GameRunner(
      players.map((p) => p.id),
      setup.pace,
      createAnnouncer(players, data, {
        special: () => {
          if (result?.mode === 'solo') return result.best ? 'record' : null
          return result && champion(result.score, result.target) ? 'tournament' : null
        },
        fanfare: sounds.fanfare,
      }),
      (state) => {
        // Mikrofon se musí vypnout dřív, než začne mluvit hlas.
        listener?.follow(state.phase, state.soundOk)
        sounds.follow(state)
        setGame(state)
        if (state.phase !== 'finished') return
        allowSleep()
        result = settle(state, setup.mode, players)
        setOutcome(result)
      },
      setup.rules,
    )
    runner.current = r
    ears.current = listener
    soundtrack.current = sounds
    setHearing(listener && 'off')
    setHeard('')
    setPlaying(players)
    setMode(setup.mode)
    setOutcome(null)
    setGame(r.state)
    setScreen('game')
    void r.start()
  }

  const goHome = () => {
    setLeaving(false)
    runner.current?.dispose()
    runner.current = null
    ears.current?.stop()
    ears.current = null
    soundtrack.current?.stop()
    allowSleep()
    setGame(null)
    setScreen('home')
  }

  const place =
    screen === 'game' ? (leaving ? 'leaving' : (game?.phase === 'choosing' || game?.phase === 'finished') ? game.phase : 'game')
    : screen !== 'home' ? screen
    : editing ? 'editor' : 'home'

  const back = () => {
    if (place === 'editor') setEditing(null)
    else if (place === 'transfer') {
      setReceived(null)
      setScreen('home')
    } else if (place === 'diagnostics' || place === 'settings' || place === 'records' || place === 'install') setScreen('home')
    else if (place === 'finished') goHome()
    else if (place === 'choosing') runner.current?.resume()
    else if (place === 'leaving') setLeaving(false)
    else if (place === 'game') {
      runner.current?.pause()
      setLeaving(true)
    }
  }
  const backRef = useRef(back)
  backRef.current = back

  useEffect(() => setIdle(place === 'home'), [place])

  // Díky záznamu v historii funguje i přejetí prstem od kraje a tlačítko zpět na Androidu.
  useEffect(() => {
    if (place === 'home') return
    history.pushState(null, '')
    const onPop = () => backRef.current()
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [place])

  if (screen === 'game' && game && runner.current) {
    return game.phase === 'finished' ? (
      <Results game={game.game} playedMs={game.playedMs} players={playing} outcome={outcome} onAgain={startGame} onHome={goHome} />
    ) : (
      <GameScreen state={game} players={playing} runner={runner.current} customTasks={data.customTasks} timed={mode === 'solo'} leaving={leaving} hearing={hearing} heard={heard} onBack={back} onQuit={goHome} />
    )
  }
  if (screen === 'diagnostics') return <Diagnostics lang={data.lang} onBack={back} />
  if (screen === 'settings') return <GameSettings data={data} onChange={update} onBack={back} />
  if (screen === 'records') return <Records records={data.records} onBack={back} />
  if (screen === 'install') return <Install onBack={back} />
  if (screen === 'transfer') {
    return (
      <Transfer
        data={data}
        link={received}
        onImport={(change) => {
          update(change)
          back()
        }}
        onBack={back}
      />
    )
  }
  if (editing) {
    return (
      <PlayerEditor
        player={editing}
        onSave={(p) => {
          update({ players: data.players.map((x) => (x.id === p.id ? p : x)) })
          setEditing(null)
        }}
        onDelete={() => {
          update({
            players: data.players.filter((x) => x.id !== editing.id),
            selectedIds: data.selectedIds.filter((id) => id !== editing.id),
          })
          setEditing(null)
        }}
        onBack={back}
      />
    )
  }
  return (
    <Home
      data={data}
      saved={saved}
      clipsReady={clipsReady}
      onRetrySounds={() => void loadSounds()}
      onChange={update}
      onEdit={setEditing}
      onVoice={(voice) => {
        update({ voice })
        return loadSounds({ ...data, voice })
      }}
      onStart={startGame}
      onSettings={() => setScreen('settings')}
      onRecords={() => setScreen('records')}
      onTransfer={() => setScreen('transfer')}
      onInstall={() => setScreen('install')}
      onDiagnostics={() => setScreen('diagnostics')}
    />
  )
}
