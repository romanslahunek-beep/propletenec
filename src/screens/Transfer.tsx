import jsQR from 'jsqr'
import qrcode from 'qrcode-generator'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { isIphone, isStandalone } from '../device'
import type { SavedData } from '../storage'
import { useTexts } from '../texts'
import { decode, encode, LONGEST_QR, merge, type Incoming } from '../transfer'
import { BackButton } from './BackButton'

interface Props {
  data: SavedData
  /** Odkaz, kterým se appka otevřela, když v něm byli hráči. */
  link: string | null
  onImport(change: Partial<SavedData>): void
  onBack(): void
}

export function Transfer({ data, link, onImport, onBack }: Props) {
  const t = useTexts()
  const [code, setCode] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [scanning, setScanning] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<Incoming | null>(null)

  const receive = async (text: string) => {
    setScanning(false)
    const found = await decode(text)
    setIncoming(found)
    setProblem(found ? null : t.badCode)
  }

  useEffect(() => {
    void encode(data, new URL('./', location.href).href).then(setCode, () => setProblem(t.transferMissing))
    if (link) void receive(link)
  }, [])

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(t.copied)
    } catch {
      setCopied(t.copyByHand)
    }
  }

  if (scanning) {
    return (
      <div className="page">
        <main className="scroll">
          <BackButton onClick={() => setScanning(false)} />
          <h1>{t.scan}</h1>
          <Scanner
            onCode={(text) => void receive(text)}
            onFail={() => {
              setScanning(false)
              setProblem(t.cameraFailed)
            }}
          />
          <p className="hint">{t.scanHint}</p>
        </main>
      </div>
    )
  }

  if (incoming) {
    // Kód naskenovaný fotoaparátem se otevře v Safari, které má jinou paměť než appka na ploše.
    const inSafari = link !== null && isIphone() && !isStandalone()
    return (
      <div className="page">
        <main className="scroll">
          <BackButton onClick={() => (inSafari ? onBack() : setIncoming(null))} />
          <h1>{t.incoming}</h1>
          <ul className="arrivals">
            {incoming.players.map((p) => (
              <li key={p.name}><span className="avatar" style={{ background: p.color }}>{p.avatar}</span> {p.name}</li>
            ))}
          </ul>
          {inSafari ? (
            <ol className="help">{t.safariSteps.map((s) => <li key={s}>{s}</li>)}</ol>
          ) : (
            <p className="hint">{t.incomingHint}</p>
          )}
        </main>
        <footer className="dock">
          {inSafari && <button className="primary" onClick={() => copy(link)}>{copied ?? t.copyCode}</button>}
          <button className={inSafari ? 'secondary' : 'primary'} onClick={() => onImport(merge(data, incoming))}>
            {inSafari ? t.importSafari : t.importHere}
          </button>
        </footer>
      </div>
    )
  }

  const paste = (e: FormEvent) => {
    e.preventDefault()
    void receive(pasted)
  }

  return (
    <div className="page">
      <main className="scroll">
        <BackButton onClick={onBack} />
        <h1>{t.transfer}</h1>
        {problem && <p className="notice" role="alert">{problem}</p>}

        <section>
          <h2>{t.send}</h2>
          {data.players.length === 0 ? (
            <p className="hint">{t.nothingToSend}</p>
          ) : code && (
            <>
              {code.length <= LONGEST_QR ? <><QrCode text={code} /><p className="hint">{t.sendHint}</p></> : <p className="hint">{t.tooLong}</p>}
              <button className="secondary" onClick={() => copy(code)}>{copied ?? t.copyCode}</button>
              <p className="hint">{t.copyHint}</p>
              {copied === t.copyByHand && <input readOnly value={code} aria-label={t.copyCode} onFocus={(e) => e.target.select()} />}
            </>
          )}
        </section>

        <section>
          <h2>{t.receive}</h2>
          <button className="secondary" onClick={() => {
            setProblem(null)
            setScanning(true)
          }}>
            {t.scan}
          </button>
          <p className="hint">{t.orPaste}</p>
          <form className="add" onSubmit={paste}>
            <input value={pasted} placeholder={t.pasteHere} aria-label={t.pasteHere} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => setPasted(e.target.value)} />
            <button disabled={!pasted.trim()}>{t.useCode}</button>
          </form>
        </section>
      </main>
    </div>
  )
}

function QrCode({ text }: { text: string }) {
  const qr = qrcode(0, 'L')
  qr.addData(text)
  qr.make()
  const size = qr.getModuleCount()
  let path = ''
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`
  return (
    <svg className="qr" viewBox={`-4 -4 ${size + 8} ${size + 8}`} shapeRendering="crispEdges" role="img" aria-label="QR">
      <path d={path} />
    </svg>
  )
}

const SCAN_SIZE = 720

function Scanner({ onCode, onFail }: { onCode(text: string): void; onFail(): void }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    let live = true
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout>
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SCAN_SIZE
    const picture = canvas.getContext('2d', { willReadFrequently: true })!

    const look = () => {
      const { videoWidth: w, videoHeight: h } = video.current!
      if (w > 0) {
        const side = Math.min(w, h)
        picture.drawImage(video.current!, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SCAN_SIZE, SCAN_SIZE)
        const found = jsQR(picture.getImageData(0, 0, SCAN_SIZE, SCAN_SIZE).data, SCAN_SIZE, SCAN_SIZE, { inversionAttempts: 'dontInvert' })
        if (found?.data) return onCode(found.data)
      }
      timer = setTimeout(look, 150)
    }

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
        if (!live) return stream.getTracks().forEach((track) => track.stop())
        video.current!.srcObject = stream
        await video.current!.play()
        if (live) look()
      } catch {
        if (live) onFail()
      }
    }
    void start()
    return () => {
      live = false
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])
  return <video ref={video} className="scanner" playsInline muted />
}
