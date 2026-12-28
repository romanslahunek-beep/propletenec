import { useState, type FormEvent } from 'react'
import { nameSlug } from '../audio/names'
import type { VoiceId } from '../audio/voices'
import { MAX_PLAYERS } from '../game/engine'
import { MAX_PAUSE, MIN_PAUSE, NAME_LENGTH, newPlayer, type Player, type SavedData } from '../storage'
import { Ribbons } from './Ribbons'
import { SoundCheck } from './SoundCheck'

interface Props {
  data: SavedData
  saved: boolean
  clipsReady: boolean | null
  onRetrySounds(): void
  onChange(change: Partial<SavedData>): void
  onEdit(player: Player): void
  onVoice(voice: VoiceId): Promise<boolean>
  onStart(): void
  onSettings(): void
  onRecords(): void
  onDiagnostics(): void
}

export function Home({ data, saved, clipsReady, onRetrySounds, onChange, onEdit, onVoice, onStart, onSettings, onRecords, onDiagnostics }: Props) {
  const [name, setName] = useState('')
  const { players, selectedIds, pauseSeconds } = data
  const full = selectedIds.length >= MAX_PLAYERS

  const unknown = players.filter((p) => selectedIds.includes(p.id) && !nameSlug(p.name)).map((p) => p.name)

  const extras = [...data.specials, data.quips, data.speedUp, data.kids, data.soloChallenge, data.tournament].filter(Boolean).length

  const add = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    const player = newPlayer(trimmed, players)
    onChange({
      players: [...players, player],
      selectedIds: full ? selectedIds : [...selectedIds, player.id],
    })
    setName('')
  }

  const toggle = (id: string) => {
    if (selectedIds.includes(id)) onChange({ selectedIds: selectedIds.filter((x) => x !== id) })
    else if (!full) onChange({ selectedIds: [...selectedIds, id] })
  }

  return (
    <div className="page">
      <main className="scroll">
        <header className="brand">
          <Ribbons />
          <h1>Propletenec</h1>
        </header>

        {!data.helpSeen && (
          <section className="intro">
            <h2>Jak se hraje</h2>
            <ol>
              <li>Přidej hráče a ťukni na Start.</li>
              <li>Polož telefon k podložce, ať je vidět a slyšet. Tahy losuje a hlásí sám.</li>
              <li>Kdo spadne, vypadává. Ťukněte na „Hráč spadl“. Poslední na podložce vyhrává.</li>
            </ol>
            <button onClick={() => onChange({ helpSeen: true })}>Rozumím</button>
          </section>
        )}

        <section>
          <h2>Kdo dnes hraje?</h2>
          {players.length > 0 && (
            <ul className="players">
              {players.map((p) => {
                const order = selectedIds.indexOf(p.id)
                return (
                  <li key={p.id} style={{ '--player': p.color } as React.CSSProperties}>
                    <button className="player" aria-pressed={order >= 0} disabled={order < 0 && full} onClick={() => toggle(p.id)}>
                      <span className="avatar">{p.avatar}</span>
                      <span className="name">{p.name}</span>
                      <span className="order">{order >= 0 ? order + 1 : ''}</span>
                    </button>
                    <button className="edit" aria-label={`Upravit: ${p.name}`} onClick={() => onEdit(p)}>
                      Upravit
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <form className="add" onSubmit={add}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={NAME_LENGTH}
              placeholder="Jméno hráče"
              aria-label="Jméno nového hráče"
              autoComplete="off"
              autoCorrect="off"
              enterKeyHint="done"
            />
            <button disabled={!name.trim()}>Přidat</button>
          </form>
          {unknown.length > 0 && (
            <p className="hint">
              Hlas neumí: {unknown.join(', ')}. Ve hře místo toho řekne pořadí, třeba „První hráč“.
            </p>
          )}
          {full && <p className="hint">Hrát může nejvýš {MAX_PLAYERS} hráčů.</p>}
          {!saved && <p className="hint">Telefon odmítl hráče uložit, po zavření appky zmizí.</p>}
        </section>

        <section>
          <h2>
            Pauza mezi tahy <output>{pauseSeconds} s</output>
          </h2>
          <input
            type="range"
            min={MIN_PAUSE}
            max={MAX_PAUSE}
            value={pauseSeconds}
            aria-label="Pauza mezi tahy v sekundách"
            onChange={(e) => onChange({ pauseSeconds: Number(e.target.value) })}
          />
        </section>

        <button className="card" onClick={onSettings}>
          <span>
            <strong>Režimy a speciální tahy</strong>
            <small>{extras === 0 ? 'Vypnuté, hraje se čistý základ' : `Zapnuté volby: ${extras}`}</small>
          </span>
          <b>Nastavit</b>
        </button>
        {(data.soloChallenge || data.records.length > 0) && (
          <button className="card" onClick={onRecords}>
            <strong>Rekordy</strong>
            <b>Zobrazit</b>
          </button>
        )}

        <SoundCheck
          ready={clipsReady === true}
          voice={data.voice}
          onVoice={onVoice}
        />
        <button className="link" onClick={onDiagnostics}>
          Kontrola telefonu a test povelů hlasem
        </button>
      </main>

      <footer className="dock">
        {clipsReady === false ? (
          <>
            <p className="hint">Nahrávky se nestáhly. Zkontroluj internet.</p>
            <button className="primary" onClick={onRetrySounds}>Zkusit znovu</button>
          </>
        ) : (
          <button className="primary" disabled={selectedIds.length === 0 || !clipsReady} onClick={onStart}>
            {!clipsReady ? 'Připravuji zvuk…' : selectedIds.length === 0 ? 'Přidej hráče' : 'Start'}
          </button>
        )}
      </footer>
    </div>
  )
}
