interface Props {
  title: string
  text: string
  on: boolean
  onToggle(on: boolean): void
}

export function Switch({ title, text, on, onToggle }: Props) {
  return (
    <button className="switch" role="switch" aria-checked={on} onClick={() => onToggle(!on)}>
      <span>
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <i />
    </button>
  )
}
