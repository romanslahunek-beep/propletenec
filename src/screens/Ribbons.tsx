const wave = (y: number, up: number) =>
  `M-20 ${y} C 50 ${y} 60 ${y + up} 110 ${y + up} S 170 ${y} 220 ${y} S 280 ${y + up} 330 ${y + up} S 390 ${y} 440 ${y}`

/** Čtyři pruhy v barvách podložky, které se proplétají. Motiv appky. */
export function Ribbons() {
  const strands: [string, string][] = [
    ['#e5262b', wave(30, 60)],
    ['#1f66ff', wave(90, -60)],
    ['#ffc900', wave(58, 62)],
    ['#0a9d4a', wave(120, -62)],
  ]
  return (
    <svg className="ribbons" viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {strands.map(([color, d]) => (
        <g key={color}>
          <path d={d} pathLength="1" stroke="#1b1435" strokeWidth="25" />
          <path d={d} pathLength="1" stroke={color} strokeWidth="17" />
        </g>
      ))}
    </svg>
  )
}
