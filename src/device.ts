export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Verze iOS, nebo null mimo iPhone. Od iOS 26 Safari hlásí natrvalo 18.x, pro porovnání to stačí. */
export function iosVersion(ua = navigator.userAgent): number | null {
  const m = /iPhone OS (\d+)_(\d+)/.exec(ua)
  return m ? Number(m[1]) + Number(m[2]) / 100 : null
}

export const isIphone = () => /iPhone|iPad/.test(navigator.userAgent)
export const isPhone = () => isIphone() || /Android/.test(navigator.userAgent)
