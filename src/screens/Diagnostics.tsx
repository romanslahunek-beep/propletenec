import { useEffect, useRef, useState } from 'react'
import { earsLog, listenOnce, matchCommand, recognitionClass, type Command } from '../audio/commands'
import { audioInfo, playClip, setAudioSession, stopVoice, unlock } from '../audio/voice'
import { isStandalone } from '../device'
import { offlineProgress } from '../offline'
import { useTexts, type Lang } from '../texts'
import { BackButton } from './BackButton'
import { allowSleep, keepAwake, wakeStatus } from '../wakeLock'

const ROUNDS: Command[] = ['next', 'repeat', 'pause', 'resume', 'fell']

export function Diagnostics({ lang, onBack }: { lang: Lang; onBack(): void }) {
  const t = useTexts()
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
    for (const [i, command] of ROUNDS.entries()) {
      const word = t.words[command]
      setPrompt({ round: i + 1, word, now: false })
      setAudioSession('playback')
      const played = await playClip('listen')
      if (!alive.current) return
      setPrompt({ round: i + 1, word, now: true })
      setAudioSession('play-and-record')
      const heard = await listenOnce(lang)
      if (!alive.current) return setAudioSession('playback')
      const ok = matchCommand(heard.text, lang) === command
      if (ok) hits++
      lines.push(`${ok ? '✓' : '✗'} ${t.heardLine(word, heard.problem ?? `„${heard.text}“`)}${played ? '' : t.notPlayed}`)
      setLog([...lines])
    }
    setAudioSession('playback')
    const after = await playClip('test')
    setLog([...lines, t.recognised(hits, ROUNDS.length), t.afterMic(after)])
    setPrompt(null)
  }

  const audio = audioInfo()
  const facts = [
    t.fromHome(isStandalone()),
    t.voiceFact(audio.voice, audio.clips),
    t.outputFact(audio.context),
    t.silentFact(audio.session),
    `${t.awakeFact} ${t.awake[wakeStatus]}${awakeSince ? ` (${Math.floor((Date.now() - awakeSince) / 1000)} s)` : ''}`,
    t.commandsFact(recognitionClass() !== undefined),
    // Bez service workeru by se appka bez internetu neotevřela, i kdyby nahrávky byly stažené.
    t.offlineFact(navigator.serviceWorker?.controller ? offlineProgress : null),
    `${t.versionFact} ${__BUILD__}`,
  ]

  const copy = async () => {
    const text = [...facts, navigator.userAgent, ...log, ...(earsLog.length > 0 ? [t.earsLog, ...earsLog] : [])].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(t.copied)
    } catch {
      setCopied(t.copyFailed)
    }
  }

  if (prompt) {
    return (
      <div className={`say ${prompt.now ? 'now' : ''}`} role="status">
        <p>{t.roundOf(prompt.round, ROUNDS.length)}</p>
        <p>{prompt.now ? t.sayNow : t.sayNext}</p>
        <strong>{prompt.word}</strong>
      </div>
    )
  }

  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>{t.phoneCheck}</h1>
        <ul className="facts">{facts.map((f) => <li key={f}>{f}</li>)}</ul>

        <p className="hint">{t.computerVoices}</p>

        <section>
          <h2>{t.display}</h2>
          <p className="hint">{t.displayHint}</p>
          <button className="secondary" onClick={() => {
            if (awakeSince) allowSleep()
            else keepAwake()
            setAwakeSince(awakeSince ? null : Date.now())
          }}>
            {awakeSince ? t.displayOff : t.displayOn}
          </button>
        </section>

        <section>
          <h2>{t.commands}</h2>
          <p className="hint">
            {t.commandTestHint}
          </p>
          <button className="secondary" disabled={prompt !== null} onClick={testCommands}>
            {t.commandTest}
          </button>
          {log.length > 0 && <ul className="facts">{log.map((l) => <li key={l}>{l}</li>)}</ul>}
          {earsLog.length > 0 && (
            <>
              <p className="hint">{t.earsLog}</p>
              <ul className="facts">{earsLog.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </>
          )}
        </section>
      </main>
      <footer className="dock">
        <button className="primary" onClick={copy}>{copied ?? t.copy}</button>
      </footer>
    </div>
  )
}
