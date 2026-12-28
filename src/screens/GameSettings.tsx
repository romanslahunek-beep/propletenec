import { useEffect, useState, type FormEvent } from 'react'
import { microphoneWorks, recognitionClass } from '../audio/commands'
import { previewEffect, previewMusic, stopPreview } from '../audio/music'
import { unlock } from '../audio/voice'
import { SPECIALS } from '../game/engine'
import { FREQUENCY, MAX_WINS, MIN_PAUSE, MIN_VOLUME, MIN_WINS, TASK_LENGTH, type Frequency, type SavedData } from '../storage'
import { TASKS, useTexts } from '../texts'
import { BackButton } from './BackButton'
import { Switch } from './Switch'

/** Kratší pauza na spuštění mikrofonu a vyslovení povelu nestačí. */
const COMMAND_PAUSE = 6

interface Props {
  data: SavedData
  onChange(change: Partial<SavedData>): void
  onBack(): void
}

export function GameSettings({ data, onChange, onBack }: Props) {
  const t = useTexts()
  const [task, setTask] = useState('')
  const { specials, frequency, customTasks, quips, speedUp, kids, tournament } = data
  const alone = data.selectedIds.length === 1

  const [microphone, setMicrophone] = useState<'idle' | 'asking' | 'denied'>('idle')
  useEffect(() => stopPreview, [])

  /** Ukázka zazní hned při změně, ať je co nastavovat. */
  const setMusicOn = (on: boolean) => {
    unlock()
    if (on) previewMusic(data.musicVolume)
    else stopPreview()
    onChange({ music: on, ...(on && { commands: false }) })
  }
  const setEffectsOn = (on: boolean) => {
    unlock()
    if (on) previewEffect(data.effectsVolume)
    onChange({ effects: on })
  }

  const setCommandsOn = async (on: boolean) => {
    setMicrophone('idle')
    if (!on) return onChange({ commands: false })
    unlock()
    stopPreview()
    setMicrophone('asking')
    const works = await microphoneWorks(data.lang)
    setMicrophone(works ? 'idle' : 'denied')
    if (works) onChange({ commands: true, music: false })
  }

  const addTask = (e: FormEvent) => {
    e.preventDefault()
    if (!task.trim()) return
    onChange({ customTasks: [...customTasks, task.trim()] })
    setTask('')
  }

  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>{t.settings}</h1>

        <section className="switches">
          <h2>{t.modes}</h2>
          <Switch
            text={t.speedUp}
            on={speedUp}
            onToggle={(on) => onChange({ speedUp: on, ...(on && { kids: false }) })}
          />
          {speedUp && (
            <label className="range">
              <span>{t.shortestPause} <output>{Math.min(data.minPauseSeconds, data.pauseSeconds)} s</output></span>
              <input type="range" min={MIN_PAUSE} max={data.pauseSeconds} value={Math.min(data.minPauseSeconds, data.pauseSeconds)} onChange={(e) => onChange({ minPauseSeconds: Number(e.target.value) })} />
            </label>
          )}
          <Switch
            text={t.kids}
            on={kids}
            onToggle={(on) => onChange({ kids: on, ...(on && { speedUp: false }) })}
          />
          <Switch
            text={t.solo}
            on={data.soloChallenge}
            onToggle={(on) => onChange({ soloChallenge: on })}
          />
          {data.soloChallenge && !alone && <p className="hint">{t.soloUnused}</p>}
          <Switch
            text={t.tournament}
            on={tournament}
            onToggle={(on) => onChange({ tournament: on })}
          />
          {tournament && (
            <label className="range">
              <span>{t.winsNeeded} <output>{data.tournamentWins}</output></span>
              <input type="range" min={MIN_WINS} max={MAX_WINS} value={data.tournamentWins} onChange={(e) => onChange({ tournamentWins: Number(e.target.value) })} />
            </label>
          )}
          {tournament && alone && <p className="hint">{t.tournamentUnused}</p>}
        </section>

        <section className="switches">
          <h2>{t.specials}</h2>
          {SPECIALS.map((id) => (
            <Switch
              key={id}
              text={t.special[id]}
              on={specials.includes(id)}
              onToggle={(on) => onChange({ specials: on ? [...specials, id] : specials.filter((s) => s !== id) })}
            />
          ))}
          {specials.includes('swap') && kids && <p className="hint">{t.swapKids}</p>}
          {specials.includes('swap') && !kids && data.selectedIds.length < 2 && (
            <p className="hint">{t.swapAlone}</p>
          )}
        </section>

        <section>
          <h2>{t.howOften}</h2>
          <div className="voices">
            {(Object.keys(FREQUENCY) as Frequency[]).map((id) => (
              <button key={id} disabled={specials.length === 0} aria-pressed={frequency === id} onClick={() => onChange({ frequency: id })}>
                {t.frequency[id]}
              </button>
            ))}
          </div>
          <p className="hint">
            {specials.length === 0 ? t.noSpecials : t.someSpecials}
          </p>
        </section>

        <section className="switches">
          <h2>{t.sounds}</h2>
          <Switch text={t.music} on={data.music} onToggle={setMusicOn} />
          {data.music && (
            <Volume label={t.musicVolume} value={data.musicVolume} onChange={(musicVolume) => onChange({ musicVolume })} onPreview={previewMusic} />
          )}
          <Switch text={t.effects} on={data.effects} onToggle={setEffectsOn} />
          {data.effects && (
            <Volume label={t.effectsVolume} value={data.effectsVolume} onChange={(effectsVolume) => onChange({ effectsVolume })} onPreview={previewEffect} />
          )}
          <Switch
            text={t.quips}
            on={quips}
            onToggle={(on) => onChange({ quips: on })}
          />
        </section>

        <section className="switches">
          <h2>{t.commands}</h2>
          {recognitionClass() ? (
            <>
              <Switch text={t.commandsSwitch} on={data.commands} onToggle={(on) => void setCommandsOn(on)} />
              <p className="hint">{microphone === 'asking' ? t.asking : microphone === 'denied' ? t.commandsDenied : t.commandsHelp}</p>
              {data.commands && data.pauseSeconds < COMMAND_PAUSE && <p className="notice">{t.commandsShort(data.pauseSeconds, COMMAND_PAUSE)}</p>}
            </>
          ) : (
            <p className="hint">{t.commandsMissing}</p>
          )}
        </section>

        {specials.includes('task') && (
          <section>
            <h2>{t.customTasks}</h2>
            {customTasks.length > 0 && (
              <ul className="tasks">
                {customTasks.map((custom, i) => (
                  <li key={`${i}-${custom}`}>
                    <span>{custom}</span>
                    <button className="danger" aria-label={t.deleteTask(custom)} onClick={() => onChange({ customTasks: customTasks.filter((_, j) => j !== i) })}>
                      {t.delete}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form className="add" onSubmit={addTask}>
              <input value={task} maxLength={TASK_LENGTH} placeholder={t.taskExample} aria-label={t.newTask} autoComplete="off" enterKeyHint="done" onChange={(e) => setTask(e.target.value)} />
              <button disabled={!task.trim()}>{t.add}</button>
            </form>
            <p className="hint">
              {t.customHint(TASKS[data.lang].length)}
            </p>
          </section>
        )}
      </main>
    </div>
  )
}

interface VolumeProps {
  label: string
  value: number
  onChange(value: number): void
  onPreview(value: number): void
}

function Volume({ label, value, onChange, onPreview }: VolumeProps) {
  /** Ukázka až po puštění posuvníku, dřív iPhone zvuk nepovolí. */
  const preview = () => {
    unlock()
    onPreview(value)
  }
  return (
    <label className="range">
      <span>{label} <output>{value} %</output></span>
      <input type="range" min={MIN_VOLUME} max={100} step={10} value={value} onPointerUp={preview} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}
