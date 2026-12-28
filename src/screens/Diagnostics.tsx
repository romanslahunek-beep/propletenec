import { useEffect, useRef, useState } from 'react'
import { listenOnce, matchCommand, recognitionClass, type Command } from '../audio/commands'
import { audioInfo, playClip, setAudioSession, stopVoice, unlock } from '../audio/voice'
import { isStandalone } from '../device'
import { BackButton } from './BackButton'
import { allowSleep, keepAwake, wakeStatus } from '../wakeLock'

const ROUNDS: [string, Command][] = [
  ['Další', 'next'],
  ['Zopakuj', 'repeat'],
  ['Pauza', 'pause'],
  ['Pokračuj', 'resume'],
  ['Spadl jsem', 'fell'],
]

export function Diagnostics({ onBack }: { onBack(): void }) {
  const [prompt, setPrompt] = useState<{ round: number; word: string; now: boolean } | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [awakeSince, setAwakeSince] = useState<number | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [, refresh] = useState(0)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    const timer = setInterval(() => refresh((n) => n + 1), 1000)
    return () => {
      alive.current = false
      clearInterval(timer)
      stopVoice()
      allowSleep()
    }
  }, [])

  /** Napodobí hru: nahrávka, pak poslech, a tak dokola. Právě tohle se na iPhonu umí zaseknout. */
  const testCommands = async () => {
    unlock()
    setLog([])
    const lines: string[] = []
    let hits = 0
    for (const [i, [word, command]] of ROUNDS.entries()) {
      setPrompt({ round: i + 1, word, now: false })
      setAudioSession('playback')
      const played = await playClip('listen')
      if (!alive.current) return
      setPrompt({ round: i + 1, word, now: true })
      setAudioSession('play-and-record')
      const heard = await listenOnce()
      if (!alive.current) return setAudioSession('playback')
      const ok = matchCommand(heard.text) === command
      if (ok) hits++
      lines.push(`${ok ? '✓' : '✗'} Mělo zaznít „${word}“, telefon slyšel: ${heard.problem ?? `„${heard.text}“`}${played ? '' : ' (nahrávka nezazněla)'}`)
      setLog([...lines])
    }
    setAudioSession('playback')
    const after = await playClip('test')
    setLog([...lines, `Rozpoznáno ${hits} z ${ROUNDS.length}`, `Zvuk po mikrofonu: ${after ? 'hraje' : 'nehraje'}`])
    setPrompt(null)
  }

  const audio = audioInfo()
  const facts = [
    `Spuštěno z plochy: ${isStandalone() ? 'ano' : 'ne'}`,
    `Hlas: ${audio.voice}, nahrávky: ${audio.clips}`,
    `Zvukový výstup: ${audio.context}`,
    `Přehrání v tichém režimu: ${audio.session ? 'telefon umí' : 'telefon neumí'}`,
    `Ochrana displeje: ${wakeStatus}${awakeSince ? ` (${Math.floor((Date.now() - awakeSince) / 1000)} s)` : ''}`,
    `Povely hlasem: ${recognitionClass() ? 'telefon nabízí' : 'telefon neumí'}`,
    `Verze: ${__BUILD__}`,
  ]

  const copy = async () => {
    const text = [...facts, navigator.userAgent, ...log].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied('Zkopírováno')
    } catch {
      setCopied('Nejde kopírovat, pošli snímek obrazovky')
    }
  }

  if (prompt) {
    return (
      <div className={`say ${prompt.now ? 'now' : ''}`} role="status">
        <p>{prompt.round} z {ROUNDS.length}</p>
        <p>{prompt.now ? 'Řekni teď nahlas:' : 'Za chvíli řekneš:'}</p>
        <strong>{prompt.word}</strong>
      </div>
    )
  }

  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>Kontrola telefonu</h1>
        <ul className="facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>

        <p className="hint">Hlasy v appce vytvořil počítač (Supertonic 3).</p>

        <section>
          <h2>Displej</h2>
          <p className="hint">Zapni a nech telefon ležet déle, než za jak dlouho běžně zhasne.</p>
          <button className="secondary" onClick={() => {
            if (awakeSince) allowSleep()
            else keepAwake()
            setAwakeSince(awakeSince ? null : Date.now())
          }}>
            {awakeSince ? 'Vypnout test displeje' : 'Test displeje'}
          </button>
        </section>

        <section>
          <h2>Povely hlasem</h2>
          <p className="hint">
            Na displeji se postupně ukáže pět slov. Po „Teď mluv“ přečti nahlas přesně to slovo, které vidíš. Telefon se zeptá na mikrofon a zvuk může zpracovat Apple na svých serverech.
          </p>
          <button className="secondary" disabled={prompt !== null} onClick={testCommands}>
            Spustit test povelů
          </button>
          {log.length > 0 && <ul className="facts">{log.map((l) => <li key={l}>{l}</li>)}</ul>}
        </section>
      </main>
      <footer className="dock">
        <button className="primary" onClick={copy}>{copied ?? 'Zkopírovat výsledky'}</button>
      </footer>
    </div>
  )
}
