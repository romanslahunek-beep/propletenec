import { COLORS, VANISH_TURNS, type Limb, type Turn } from '../game/engine'
import tasks from '../game/tasks.json'
import { COLOR_NAME, COLOR_TEXT, LIMB_TEXT } from '../labels'
import type { Player } from '../storage'
import { Shape } from './Shape'

interface Props {
  turn: Turn
  players: Player[]
  customTasks: string[]
}

/** Velký nápis tahu, čitelný ze 3 metrů. */
export function TurnFace({ turn, players, customTasks }: Props) {
  switch (turn.kind) {
    case 'move':
      return (
        <>
          <LimbText limb={turn.limb} />
          <p className="color">
            <span>na <Shape color={turn.color} /></span> <span>{COLOR_TEXT[turn.color]}</span>
          </p>
        </>
      )
    case 'air':
      return (
        <>
          <LimbText limb={turn.limb} />
          <p className="color">
            <span>do <svg className="shape" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 94 50H68V96H32V50H6Z" /></svg></span>
            <span>vzduchu</span>
          </p>
        </>
      )
    case 'joker':
      return (
        <>
          <LimbText limb={turn.limb} />
          <p className="color">
            <span>vyber si</span> <span>barvu</span>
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
          <p className="limb"><span>výměna</span> <span>míst</span></p>
        </>
      )
    }
    case 'vanish':
      return (
        <>
          <div className={`crossed ${turn.color}`}><Shape color={turn.color} /></div>
          <p className="color">
            <span>{COLOR_NAME[turn.color][0]}</span> <span>mizí</span>
          </p>
          <p className="note">Na {VANISH_TURNS} tahy. Kdo na ní je, zůstává.</p>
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
  return (
    <p className="limb">
      <span>{LIMB_TEXT[limb][0]}</span> <span>{LIMB_TEXT[limb][1]}</span>
    </p>
  )
}
