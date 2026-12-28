import { formatTime, type SoloRecord } from '../game/records'
import { BackButton } from './BackButton'

export function Records({ records, onBack }: { records: SoloRecord[]; onBack(): void }) {
  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>Rekordy</h1>
        {records.length === 0 ? (
          <p className="hint">Zatím žádný. Zapni Sólo výzvu v nastavení hry, vyber jednoho hráče a vydrž co nejdéle.</p>
        ) : (
          <ol className="ranking">
            {records.map((r, i) => (
              <li key={i}>
                <b>{i + 1}</b>
                <span>
                  <strong>{r.name}</strong>
                  <small>{new Date(r.date).toLocaleDateString('cs-CZ')}, tahů: {r.turns}</small>
                </span>
                <output>{formatTime(r.ms)}</output>
              </li>
            ))}
          </ol>
        )}
      </main>
    </div>
  )
}
