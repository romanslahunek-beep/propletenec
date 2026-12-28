import { useState } from 'react'
import { testSound, unlock } from '../audio/voice'

export function SoundCheck({ ready }: { ready: boolean }) {
  const [step, setStep] = useState<'idle' | 'playing' | 'ask' | 'ok' | 'help'>('idle')

  const play = async () => {
    unlock()
    setStep('playing')
    setStep((await testSound()) ? 'ask' : 'help')
  }

  return (
    <section>
      <button className="secondary" disabled={!ready || step === 'playing'} onClick={play}>
        {step === 'playing' ? 'Hraje…' : 'Vyzkoušet zvuk'}
      </button>
      {step === 'ask' && (
        <div className="ask">
          <span>Zazněl hlas?</span>
          <button onClick={() => setStep('ok')}>Ano</button>
          <button onClick={() => setStep('help')}>Ne</button>
        </div>
      )}
      {step === 'ok' && <p className="hint">Výborně, můžete hrát.</p>}
      {step === 'help' && (
        <ol className="help">
          <li>Vypni tichý režim: přepni páčku na levém boku iPhonu tak, aby nebylo vidět oranžovou.</li>
          <li>Přidej hlasitost horním tlačítkem na levém boku.</li>
          <li>Odpoj sluchátka a reproduktory přes Bluetooth.</li>
          <li>Zkus zvuk znovu. Když nepomůže, zavři appku a znovu ji otevři.</li>
        </ol>
      )}
    </section>
  )
}
