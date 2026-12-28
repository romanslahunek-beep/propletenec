import { useContext } from 'react'
import { COLORS, VANISH_TURNS, type Limb, type Turn } from '../game/engine'
import type { Player } from '../storage'
import { LangContext, TASKS, useTexts } from '../texts'
import { Shape } from './Shape'

interface Props {
  turn: Turn
  players: Player[]
  customTasks: string[]
}

/** Velký nápis tahu, čitelný ze 3 metrů. */
export function TurnFace({ turn, players, customTasks }: Props) {
  const t = useTexts()
  const tasks = TASKS[useContext(LangContext)]
  switch (turn.kind) {
    case 'move':
      return (
        <>
          <LimbText limb={turn.limb} />
          <p className="color">
            <span>{t.on} <Shape color={turn.color} /></span> <span>{t.onColor[turn.color]}</span>
          </p>
        </>
      )
    case 'air':
      return (
        <>
          <LimbText limb={turn.limb} />
          <p className="color">
            <span>{t.air[0]} <svg className="shape" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 94 50H68V96H32V50H6Z" /></svg></span>
            <span>{t.air[1]}</span>
          </p>
        </>
      )
    case 'joker':
      return (
        <>
          <LimbText limb={turn.limb} />
          <p className="color">
            <span>{t.joker[0]}</span> <span>{t.joker[1]}</span>
          </p>
          <div className="all-shapes">{COLORS.map((c) => <Shape key={c} color={c} />)}</div>
        </>
      )
    case 'task': {
      const text = tasks[turn.task] ?? customTasks[turn.task - tasks.length]!
      return <p className={`task-text ${text.length > 45 ? 'long' : ''}`}>{text}</p>
    }
    case 'swap': {
      const partner = players.find((p) => p.id === turn.partnerId)!
      return (
        <>
          <PlayerName player={partner} />
          <p className="limb"><span>{t.swap[0]}</span> <span>{t.swap[1]}</span></p>
        </>
      )
    }
    case 'vanish':
      return (
        <>
          <div className={`crossed ${turn.color}`}><Shape color={turn.color} /></div>
          <p className="color">
            <span>{t.vanish[turn.color][0]}</span> <span>{t.vanish[turn.color][1]}</span>
          </p>
          <p className="note">{t.vanishNote(VANISH_TURNS)}</p>
        </>
      )
  }
}

export function PlayerName({ player }: { player: Player }) {
  return (
    <p className="who" style={{ '--chars': Math.max(6, player.name.length) } as React.CSSProperties}>
      {player.avatar} {player.name}
    </p>
  )
}

function LimbText({ limb }: { limb: Limb }) {
  const [side, part] = useTexts().limb[limb]
  return (
    <p className="limb">
      <span>{side}</span> <span>{part}</span>
    </p>
  )
}
