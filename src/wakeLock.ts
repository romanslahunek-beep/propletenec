/** Drží displej rozsvícený během hry. */
import { iosVersion, isStandalone } from './device'

let wanted = false
let lock: WakeLockSentinel | null = null
let video: HTMLVideoElement | null = null
export type WakeStatus = 'off' | 'native' | 'video' | 'failed'
export let wakeStatus: WakeStatus = 'off'

/** V appce z plochy funguje Wake Lock až od iOS 18.4, dřív se jen tváří, že ano. */
function nativeWorks() {
  const ios = iosVersion()
  return 'wakeLock' in navigator && !(ios !== null && ios < 18.04 && isStandalone())
}

async function request() {
  if (!wanted || document.visibilityState !== 'visible') return
  if (nativeWorks()) {
    if (lock && !lock.released) return
    try {
      const granted = await navigator.wakeLock.request('screen')
      if (!wanted) return void granted.release()
      lock = granted
      wakeStatus = 'native'
      return
    } catch {
      // Systém odmítl (třeba úsporný režim), zkusíme video.
    }
  }
  await playVideo()
}

/** Záloha: iPhone nezhasne, dokud hraje video se zvukovou stopou bez atributu loop. */
async function playVideo() {
  if (!video) {
    video = document.createElement('video')
    video.src = './media/awake.mp4'
    video.playsInline = true
    video.className = 'awake-video'
    video.addEventListener('timeupdate', () => {
      if (video!.currentTime > 20) video!.currentTime = 0
    })
    document.body.append(video)
  }
  try {
    await video.play()
    wakeStatus = 'video'
  } catch {
    wakeStatus = 'failed'
  }
}

/** Volej při ťuknutí, záložní video jinak iPhone nepustí. */
export function keepAwake() {
  wanted = true
  void request()
}

export function allowSleep() {
  wanted = false
  void lock?.release()
  lock = null
  video?.pause()
  wakeStatus = 'off'
}

document.addEventListener('visibilitychange', () => void request())
