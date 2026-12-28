import { useState } from 'react'
import { testSound, unlock } from '../audio/voice'
import { VOICES, type VoiceId } from '../audio/voices'
import { useTexts } from '../texts'

interface Props {
  ready: boolean
  voice: VoiceId
  /** Přepne hlas a počká, až se načte. */
  onVoice(voice: VoiceId): Promise<boolean>
}

export function SoundCheck({ ready, voice, onVoice }: Props) {
  const t = useTexts()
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
      <h2>{t.voice}</h2>
      <div className="voices">
        {VOICES.map((v) => (
          <button key={v.id} aria-pressed={v.id === voice} onClick={() => choose(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      <button className="secondary" disabled={!ready || step === 'playing'} onClick={play}>
        {step === 'playing' ? t.playing : t.trySound}
      </button>
      {step === 'ask' && (
        <div className="ask">
          <span>{t.heardIt}</span>
          <button onClick={() => setStep('ok')}>{t.yes}</button>
          <button onClick={() => setStep('help')}>{t.no}</button>
        </div>
      )}
      {step === 'ok' && <p className="hint">{t.soundOk}</p>}
      {step === 'help' && (
        <ol className="help">
          {t.soundHelp.map((step) => <li key={step}>{step}</li>)}
        </ol>
      )}
    </section>
  )
}
