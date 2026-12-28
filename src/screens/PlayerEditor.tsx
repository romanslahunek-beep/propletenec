import { useState } from 'react'
import { nameSlug } from '../audio/names'
import { AVATARS, NAME_LENGTH, PLAYER_COLORS, type Player } from '../storage'
import { useTexts } from '../texts'
import { BackButton } from './BackButton'

interface Props {
  player: Player
  onSave(player: Player): void
  onDelete(): void
  onBack(): void
}

export function PlayerEditor({ player, onSave, onDelete, onBack }: Props) {
  const t = useTexts()
  const [draft, setDraft] = useState(player)
  const [confirm, setConfirm] = useState(false)
  const name = draft.name.trim()

  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <div className="big-avatar" style={{ background: draft.color }}>{draft.avatar}</div>
        <section>
          <h2>{t.name}</h2>
          <input
            value={draft.name}
            maxLength={NAME_LENGTH}
            aria-label={t.name}
            autoComplete="off"
            autoCorrect="off"
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          {name && !nameSlug(name) && (
            <p className="hint">{t.unknownName}</p>
          )}
        </section>
        <section>
          <h2>{t.color}</h2>
          <div className="options">
            {PLAYER_COLORS.map((c, i) => (
              <button key={c} style={{ background: c }} aria-label={t.colorNumber(i + 1)} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })} />
            ))}
          </div>
        </section>
        <section>
          <h2>{t.avatar}</h2>
          <div className="options">
            {AVATARS.map((a) => (
              <button key={a} aria-pressed={draft.avatar === a} onClick={() => setDraft({ ...draft, avatar: a })}>{a}</button>
            ))}
          </div>
        </section>
        {confirm ? (
          <div className="ask">
            <span>{t.reallyDelete}</span>
            <button className="danger" onClick={onDelete}>{t.delete}</button>
            <button onClick={() => setConfirm(false)}>{t.keep}</button>
          </div>
        ) : (
          <button className="link danger" onClick={() => setConfirm(true)}>{t.deletePlayer}</button>
        )}
      </main>
      <footer className="dock">
        <button className="primary" disabled={!name} onClick={() => onSave({ ...draft, name })}>{t.save}</button>
      </footer>
    </div>
  )
}
