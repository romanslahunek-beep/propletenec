import { useEffect, useRef, useState } from 'react'
import { createAnnouncer, loadClips, unlock } from './audio/voice'
import { GameRunner, type RunnerState } from './game/runner'
import { Diagnostics } from './screens/Diagnostics'
import { GameScreen } from './screens/GameScreen'
import { Home } from './screens/Home'
import { PlayerEditor } from './screens/PlayerEditor'
import { Results } from './screens/Results'
import { load, save, type Player, type SavedData } from './storage'
import { allowSleep, keepAwake } from './wakeLock'

type Screen = 'home' | 'game' | 'diagnostics'

export function App() {
  const [data, setData] = useState(load)
  const [saved, setSaved] = useState(true)
  const [screen, setScreen] = useState<Screen>('home')
  const [editing, setEditing] = useState<Player | null>(null)
  const [clipsReady, setClipsReady] = useState<boolean | null>(null)
  const [game, setGame] = useState<RunnerState | null>(null)
  const [playing, setPlaying] = useState<Player[]>([])
  const runner = useRef<GameRunner | null>(null)

  const loadSounds = () => {
    setClipsReady(null)
    void loadClips().then(setClipsReady)
  }
  useEffect(loadSounds, [])

  // Skrytá appka nehraje. Pokračuje se ťuknutím, které zároveň obnoví zvuk.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return
      const phase = runner.current?.state.phase
      if (phase === 'announcing' || phase === 'countdown') runner.current!.pause()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const update = (change: Partial<SavedData>) => {
    const next = { ...data, ...change }
    setData(next)
    setSaved(save(next))
  }

  const startGame = () => {
    unlock()
    keepAwake()
    if (!data.helpSeen) update({ helpSeen: true })
    const players = data.selectedIds.map((id) => data.players.find((p) => p.id === id)!)
    runner.current?.dispose()
    const r = new GameRunner(
      players.map((p) => p.id),
      data.pauseSeconds * 1000,
      createAnnouncer(players),
      (state) => {
        setGame(state)
        if (state.phase === 'finished') allowSleep()
      },
    )
    runner.current = r
    setPlaying(players)
    setGame(r.state)
    setScreen('game')
    void r.start()
  }

  const goHome = () => {
    runner.current?.dispose()
    runner.current = null
    allowSleep()
    setGame(null)
    setScreen('home')
  }

  if (screen === 'game' && game && runner.current) {
    return game.phase === 'finished' ? (
      <Results game={game.game} players={playing} onAgain={startGame} onHome={goHome} />
    ) : (
      <GameScreen state={game} players={playing} runner={runner.current} pauseMs={data.pauseSeconds * 1000} onQuit={goHome} />
    )
  }
  if (screen === 'diagnostics') return <Diagnostics onBack={() => setScreen('home')} />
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
        onBack={() => setEditing(null)}
      />
    )
  }
  return (
    <Home
      data={data}
      saved={saved}
      clipsReady={clipsReady}
      onRetrySounds={loadSounds}
      onChange={update}
      onEdit={setEditing}
      onStart={startGame}
      onDiagnostics={() => setScreen('diagnostics')}
    />
  )
}
