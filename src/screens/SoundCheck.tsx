import { useState } from 'react'
import { testSound, unlock } from '../audio/voice'
import { VOICES, type VoiceId } from '../audio/voices'

interface Props {
  ready: boolean
  voice: VoiceId
  /** Přepne hlas a počká, až se načte. */
  onVoice(voice: VoiceId): Promise<boolean>
}

export function SoundCheck({ ready, voice, onVoice }: Props) {
  const [step, setStep] = useState<'idle' | 'playing' | 'ask' | 'ok' | 'help'>('idle')

  const play = async () => {
    unlock()
    setStep('playing')
    setStep((await testSound()) ? 'ask' : 'help')
  }

  /** Vybraný hlas se hned představí. */
  const choose = async (id: VoiceId) => {
    unlock()
    setStep('idle')
    if (await onVoice(id)) void testSound()
  }

  return (
    <section>
      <h2>Hlas</h2>
      <div className="voices">
        {VOICES.map((v) => (
          <button key={v.id} aria-pressed={v.id === voice} onClick={() => choose(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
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
