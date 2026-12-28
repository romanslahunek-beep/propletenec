import type { Color } from '../game/engine'

/** Každá barva má i svůj tvar, aby šla poznat bez rozlišení barev. */
export function Shape({ color }: { color: Color }) {
  return (
    <svg className="shape" viewBox="0 0 100 100" aria-hidden="true">
      {color === 'red' && <circle cx="50" cy="50" r="44" />}
      {color === 'blue' && <rect x="10" y="10" width="80" height="80" rx="8" />}
      {color === 'yellow' && <path d="M50 8 96 90H4Z" />}
      {color === 'green' && <path d="m50 3 14 31 34 4-25 23 7 34-30-17-30 17 7-34L2 38l34-4Z" />}
    </svg>
  )
}
