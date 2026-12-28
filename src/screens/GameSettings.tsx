import { useState, type FormEvent } from 'react'
import type { Special } from '../game/engine'
import tasks from '../game/tasks.json'
import { TASK_LENGTH, type Frequency, type SavedData } from '../storage'
import { BackButton } from './BackButton'

const SPECIAL_TEXT: [Special, string, string][] = [
  ['air', 'Do vzduchu', 'Zvedni ruku nebo nohu a drž ji nahoře až do svého dalšího tahu.'],
  ['task', 'Bláznivé úkoly', 'Zazpívej, řekni vtip nebo zabuč jako kráva. Ruce i nohy zůstávají na místě.'],
  ['vanish', 'Mizející barva', 'Na tři tahy se barva nelosuje a nikdo se na ni nesmí nově postavit. Kdo na ní je, zůstává.'],
  ['joker', 'Žolík', 'Hlas řekne jen ruku nebo nohu, barvu si vybereš.'],
  ['swap', 'Výměna míst', 'Dva hráči si vymění místo a dostanou dvojnásobný čas.'],
]

const FREQUENCY_TEXT: [Frequency, string][] = [
  ['rare', 'Občas'],
  ['normal', 'Akorát'],
  ['often', 'Často'],
]

interface Props {
  data: SavedData
  onChange(change: Partial<SavedData>): void
  onBack(): void
}

export function GameSettings({ data, onChange, onBack }: Props) {
  const [task, setTask] = useState('')
  const { specials, frequency, customTasks, quips } = data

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
        <h1>Speciální tahy a hlášky</h1>

        <section className="switches">
          {SPECIAL_TEXT.map(([id, title, text]) => (
            <Switch
              key={id}
              title={title}
              text={text}
              on={specials.includes(id)}
              onToggle={(on) => onChange({ specials: on ? [...specials, id] : specials.filter((s) => s !== id) })}
            />
          ))}
          {specials.includes('swap') && data.selectedIds.length < 2 && (
            <p className="hint">Výměna míst potřebuje aspoň dva hráče. V sólo hře se nelosuje.</p>
          )}
        </section>

        <section>
          <h2>Jak často</h2>
          <div className="voices">
            {FREQUENCY_TEXT.map(([id, label]) => (
              <button key={id} disabled={specials.length === 0} aria-pressed={frequency === id} onClick={() => onChange({ frequency: id })}>
                {label}
              </button>
            ))}
          </div>
          <p className="hint">
            {specials.length === 0 ? 'Zapni aspoň jeden speciální tah.' : 'Platí pro všechny zapnuté tahy. První kolo je vždy obyčejné.'}
          </p>
        </section>

        <section className="switches">
          <Switch
            title="Vtipné hlášky"
            text="Hlas občas přihodí poznámku po tahu, po pádu a na konci hry."
            on={quips}
            onToggle={(on) => onChange({ quips: on })}
          />
        </section>

        {specials.includes('task') && (
          <section>
            <h2>Vlastní úkoly</h2>
            {customTasks.length > 0 && (
              <ul className="tasks">
                {customTasks.map((t, i) => (
                  <li key={`${i}-${t}`}>
                    <span>{t}</span>
                    <button className="danger" aria-label={`Smazat úkol: ${t}`} onClick={() => onChange({ customTasks: customTasks.filter((_, j) => j !== i) })}>
                      Smazat
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form className="add" onSubmit={addTask}>
              <input value={task} maxLength={TASK_LENGTH} placeholder="Třeba: Zapískej" aria-label="Nový úkol" autoComplete="off" enterKeyHint="done" onChange={(e) => setTask(e.target.value)} />
              <button disabled={!task.trim()}>Přidat</button>
            </form>
            <p className="hint">
              Přibalených úkolů je {tasks.length}. Vlastní čte hlas iPhonu, protože nahrané předem být nemůžou.
            </p>
          </section>
        )}
      </main>
    </div>
  )
}

function Switch({ title, text, on, onToggle }: { title: string; text: string; on: boolean; onToggle(on: boolean): void }) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={() => onToggle(!on)}>
      <span>
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <i />
    </button>
  )
}
