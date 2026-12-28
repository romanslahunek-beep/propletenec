import { useState } from 'react'
import { COLORS } from '../game/engine'
import { Shape } from './Shape'

/** Oslava vítěze: padají tvary z podložky. */
export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      color: COLORS[i % COLORS.length]!,
      style: {
        left: `${Math.random() * 100}%`,
        fontSize: `${16 + Math.random() * 22}px`,
        animationDelay: `${Math.random() * 2.5}s`,
        animationDuration: `${2.6 + Math.random() * 2}s`,
        '--turn': `${Math.random() * 900 - 450}deg`,
      } as React.CSSProperties,
    })),
  )
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} className={p.color} style={p.style}><Shape color={p.color} /></span>
      ))}
    </div>
  )
}
