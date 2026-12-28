import type { ReactNode } from 'react'
import { isIphone } from '../device'
import { useTexts } from '../texts'
import { BackButton } from './BackButton'

const Share = () => <><path d="M60 58V22M46 34l14-14 14 14" /><path d="M46 44h-8v36h44V44h-8" /></>
const Plus = ({ x }: { x: number }) => <><rect x={x} y="36" width="26" height="26" rx="7" /><path d={`M${x + 13} 43v12M${x + 7} 49h12`} /></>

/** Kresby ke krokům, ikony odpovídají těm v prohlížeči. */
const IPHONE: ReactNode[] = [
  <><circle cx="60" cy="50" r="32" /><path className="fill" d="m76 34-10 22-22 10 10-22Z" /></>,
  <Share />,
  <><path d="M12 24h96M12 74h96" opacity=".3" /><Plus x={82} /><path d="M12 49h56" /></>,
  <><rect className="on" x="16" y="34" width="52" height="30" rx="15" /><circle className="knob" cx="53" cy="49" r="11" /><path d="m82 50 9 9 17-20" /></>,
]
const ANDROID: ReactNode[] = [
  <><circle className="fill" cx="60" cy="26" r="5" /><circle className="fill" cx="60" cy="49" r="5" /><circle className="fill" cx="60" cy="72" r="5" /></>,
  <><path d="M12 24h96M12 74h96" opacity=".3" /><Plus x={12} /><path d="M52 49h56" /></>,
]

export function Install({ onBack }: { onBack(): void }) {
  const t = useTexts()
  const iphone = isIphone()
  const pictures = iphone ? IPHONE : ANDROID
  const steps = iphone ? t.installIphone : t.installAndroid
  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>{t.install}</h1>
        <ol className="steps">
          {steps.map((step, i) => (
            <li key={step}>
              <svg viewBox="0 0 120 98" aria-hidden="true">{pictures[i]}</svg>
              <span><b>{i + 1}.</b> {step}</span>
            </li>
          ))}
        </ol>
        <p className="hint">{t.installDone}</p>
      </main>
    </div>
  )
}
