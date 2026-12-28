interface Props {
  /** Název a vysvětlení. */
  text: string[]
  on: boolean
  onToggle(on: boolean): void
}

export function Switch({ text: [title, note], on, onToggle }: Props) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={() => onToggle(!on)}>
      <span>
        <strong>{title}</strong>
        <small>{note}</small>
      </span>
      <i />
    </button>
  )
}
