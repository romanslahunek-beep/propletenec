import { formatTime, type SoloRecord } from '../game/records'
import { useTexts } from '../texts'
import { BackButton } from './BackButton'

export function Records({ records, onBack }: { records: SoloRecord[]; onBack(): void }) {
  const t = useTexts()
  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>{t.records}</h1>
        {records.length === 0 ? (
          <p className="hint">{t.noRecords}</p>
        ) : (
          <ol className="ranking">
            {records.map((r, i) => (
              <li key={i}>
                <b>{i + 1}</b>
                <span>
                  <strong>{r.name}</strong>
                  <small>{t.recordTurns(new Date(r.date).toLocaleDateString(t.locale), r.turns)}</small>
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
