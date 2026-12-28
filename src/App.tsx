import { useEffect, useRef, useState } from 'react'
import { createAnnouncer, loadClips, unlock } from './audio/voice'
import { GameRunner, type RunnerState } from './game/runner'
import tasks from './game/tasks.json'
import { Diagnostics } from './screens/Diagnostics'
import { GameScreen } from './screens/GameScreen'
import { GameSettings } from './screens/GameSettings'
import { Home } from './screens/Home'
import { PlayerEditor } from './screens/PlayerEditor'
import { Results } from './screens/Results'
import { FREQUENCY, load, save, type Player, type SavedData } from './storage'
import { allowSleep, keepAwake } from './wakeLock'

type Screen = 'home' | 'game' | 'diagnostics' | 'settings'

export function App() {
  const [data, setData] = useState(load)
  const [saved, setSaved] = useState(true)
  const [screen, setScreen] = useState<Screen>('home')
  const [editing, setEditing] = useState<Player | null>(null)
  const [clipsReady, setClipsReady] = useState<boolean | null>(null)
  const [game, setGame] = useState<RunnerState | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [playing, setPlaying] = useState<Player[]>([])
  const runner = useRef<GameRunner | null>(null)

  const latestLoad = useRef(0)
  const loadSounds = async (wanted: SavedData = data) => {
    const load = ++latestLoad.current
    setClipsReady(null)
    const ok = await loadClips(wanted)
    if (load === latestLoad.current) setClipsReady(ok)
    return ok
  }
  // Nové jméno, hlas nebo zapnutá funkce si načte své nahrávky.
  const needs = JSON.stringify([data.players.map((p) => p.name), data.voice, data.specials, data.quips])
  useEffect(() => void loadSounds(), [needs])

  // Skrytá appka nehraje. Pokračuje se ťuknutím, které zároveň obnoví zvuk.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return
      const phase = runner.current?.state.phase
      if (phase === 'drawing' || phase === 'announcing' || phase === 'countdown') runner.current!.pause()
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
      createAnnouncer(players, data),
      (state) => {
        setGame(state)
        if (state.phase === 'finished') allowSleep()
      },
      {
        specials: data.specials,
        chance: FREQUENCY[data.frequency],
        taskCount: tasks.length + data.customTasks.length,
      },
    )
    runner.current = r
    setPlaying(players)
    setGame(r.state)
    setScreen('game')
    void r.start()
  }

  const goHome = () => {
    setLeaving(false)
    runner.current?.dispose()
    runner.current = null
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
    else if (place === 'diagnostics' || place === 'settings') setScreen('home')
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
      <Results game={game.game} players={playing} onAgain={startGame} onHome={goHome} />
    ) : (
      <GameScreen state={game} players={playing} runner={runner.current} customTasks={data.customTasks} leaving={leaving} onBack={back} onQuit={goHome} />
    )
  }
  if (screen === 'diagnostics') return <Diagnostics onBack={back} />
  if (screen === 'settings') return <GameSettings data={data} onChange={update} onBack={back} />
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
      onDiagnostics={() => setScreen('diagnostics')}
    />
  )
}
