import { useTexts } from '../texts'

export function BackButton({ onClick }: { onClick(): void }) {
  const t = useTexts()
  return (
    <button className="back" onClick={onClick}>
      <svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8" /></svg>
      {t.back}
    </button>
  )
}
