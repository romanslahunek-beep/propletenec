import { useState, type FormEvent } from 'react'
import { nameSlug } from '../audio/names'
import type { VoiceId } from '../audio/voices'
import { isPhone, isStandalone } from '../device'
import { MAX_PLAYERS } from '../game/engine'
import { MAX_PAUSE, MIN_PAUSE, NAME_LENGTH, newPlayer, type Player, type SavedData } from '../storage'
import { LANGS, useTexts } from '../texts'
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
  onTransfer(): void
  onInstall(): void
  onDiagnostics(): void
}

export function Home({ data, saved, clipsReady, onRetrySounds, onChange, onEdit, onVoice, onStart, onSettings, onRecords, onTransfer, onInstall, onDiagnostics }: Props) {
  const t = useTexts()
  const [name, setName] = useState('')
  const { players, selectedIds, pauseSeconds } = data
  const full = selectedIds.length >= MAX_PLAYERS

  const unknown = players.filter((p) => selectedIds.includes(p.id) && !nameSlug(p.name)).map((p) => p.name)

  const extras = [...data.specials, data.quips, data.music, data.effects, data.commands, data.speedUp, data.kids, data.soloChallenge, data.tournament].filter(Boolean).length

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

        {isPhone() && !isStandalone() && (
          <button className="card" onClick={onInstall}>
            <span>
              <strong>{t.install}</strong>
              <small>{t.installWhy}</small>
            </span>
            <b>{t.how}</b>
          </button>
        )}

        {!data.helpSeen && (
          <section className="intro">
            <h2>{t.howTo}</h2>
            <ol>
              {t.howToSteps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <button onClick={() => onChange({ helpSeen: true })}>{t.gotIt}</button>
          </section>
        )}

        <section>
          <h2>{t.whoPlays}</h2>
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
                    <button className="edit" aria-label={t.editPlayer(p.name)} onClick={() => onEdit(p)}>
                      {t.edit}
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
              placeholder={t.playerName}
              aria-label={t.newPlayerName}
              autoComplete="off"
              autoCorrect="off"
              enterKeyHint="done"
            />
            <button disabled={!name.trim()}>{t.add}</button>
          </form>
          {unknown.length > 0 && (
            <p className="hint">
              {t.unknownNames(unknown.join(', '))}
            </p>
          )}
          {full && <p className="hint">{t.maxPlayers(MAX_PLAYERS)}</p>}
          {!saved && <p className="hint">{t.notSaved}</p>}
        </section>

        <section>
          <h2>
            {t.pauseBetween} <output>{pauseSeconds} s</output>
          </h2>
          <input
            type="range"
            min={MIN_PAUSE}
            max={MAX_PAUSE}
            value={pauseSeconds}
            aria-label={t.pauseLabel}
            onChange={(e) => onChange({ pauseSeconds: Number(e.target.value) })}
          />
        </section>

        <button className="card" onClick={onSettings}>
          <span>
            <strong>{t.settingsCard}</strong>
            <small>{extras === 0 ? t.settingsNone : t.settingsSome(extras)}</small>
          </span>
          <b>{t.open}</b>
        </button>
        {(data.soloChallenge || data.records.length > 0) && (
          <button className="card" onClick={onRecords}>
            <strong>{t.records}</strong>
            <b>{t.show}</b>
          </button>
        )}

        <button className="card" onClick={onTransfer}>
          <span>
            <strong>{t.transfer}</strong>
            <small>{t.transferWhy}</small>
          </span>
          <b>{t.show}</b>
        </button>

        <section>
          <h2>Jazyk / Language</h2>
          <div className="voices">
            {LANGS.map(([id, label]) => (
              <button key={id} lang={id} aria-pressed={data.lang === id} onClick={() => onChange({ lang: id })}>{label}</button>
            ))}
          </div>
        </section>

        <SoundCheck
          ready={clipsReady === true}
          voice={data.voice}
          onVoice={onVoice}
        />
        <button className="link" onClick={onDiagnostics}>
          {t.phoneCheckLink}
        </button>
      </main>

      <footer className="dock">
        {clipsReady === false ? (
          <>
            <p className="hint">{t.clipsFailed}</p>
            <button className="primary" onClick={onRetrySounds}>{t.retry}</button>
          </>
        ) : (
          <button className="primary" disabled={selectedIds.length === 0 || !clipsReady} onClick={onStart}>
            {!clipsReady ? t.preparing : selectedIds.length === 0 ? t.addPlayer : t.start}
          </button>
        )}
      </footer>
    </div>
  )
}
