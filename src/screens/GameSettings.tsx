import { useState, type FormEvent } from 'react'
import type { Special } from '../game/engine'
import tasks from '../game/tasks.json'
import { LOWEST_PAUSE, MAX_WINS, MIN_WINS, TASK_LENGTH, type Frequency, type SavedData } from '../storage'
import { BackButton } from './BackButton'
import { Switch } from './Switch'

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
  const { specials, frequency, customTasks, quips, speedUp, kids, tournament } = data
  const alone = data.selectedIds.length === 1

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
        <h1>Nastavení hry</h1>

        <section className="switches">
          <h2>Režimy</h2>
          <Switch
            title="Zrychlování"
            text="Pauza se každým tahem trochu zkrátí. Nejde spojit s dětským režimem."
            on={speedUp}
            onToggle={(on) => onChange({ speedUp: on, ...(on && { kids: false }) })}
          />
          {speedUp && (
            <label className="range">
              <span>Nejkratší pauza <output>{Math.min(data.minPauseSeconds, data.pauseSeconds)} s</output></span>
              <input type="range" min={LOWEST_PAUSE} max={data.pauseSeconds} value={Math.min(data.minPauseSeconds, data.pauseSeconds)} onChange={(e) => onChange({ minPauseSeconds: Number(e.target.value) })} />
            </label>
          )}
          <Switch
            title="Dětský režim"
            text="O polovinu delší pauzy, dětské úkoly a nikdo se nemusí natáhnout od zelené až na červenou. Nejde spojit se zrychlováním."
            on={kids}
            onToggle={(on) => onChange({ kids: on, ...(on && { speedUp: false }) })}
          />
          <Switch
            title="Sólo výzva"
            text="Když hraje jeden hráč, měří se čas a tahy a ukládá rekord."
            on={data.soloChallenge}
            onToggle={(on) => onChange({ soloChallenge: on })}
          />
          {data.soloChallenge && !alone && <p className="hint">Teď se nepoužije, vybraný musí být právě jeden hráč.</p>}
          <Switch
            title="Turnaj"
            text="Hraje se víc kol, dokud někdo nenasbírá zvolený počet výher. Pro dva a víc hráčů."
            on={tournament}
            onToggle={(on) => onChange({ tournament: on })}
          />
          {tournament && (
            <label className="range">
              <span>Výher k vítězství <output>{data.tournamentWins}</output></span>
              <input type="range" min={MIN_WINS} max={MAX_WINS} value={data.tournamentWins} onChange={(e) => onChange({ tournamentWins: Number(e.target.value) })} />
            </label>
          )}
          {tournament && alone && <p className="hint">Teď se nepoužije, turnaj potřebuje aspoň dva hráče.</p>}
        </section>

        <section className="switches">
          <h2>Speciální tahy</h2>
          {SPECIAL_TEXT.map(([id, title, text]) => (
            <Switch
              key={id}
              title={title}
              text={text}
              on={specials.includes(id)}
              onToggle={(on) => onChange({ specials: on ? [...specials, id] : specials.filter((s) => s !== id) })}
            />
          ))}
          {specials.includes('swap') && kids && <p className="hint">V dětském režimu se výměna míst nelosuje.</p>}
          {specials.includes('swap') && !kids && data.selectedIds.length < 2 && (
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
