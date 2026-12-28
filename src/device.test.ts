import { expect, it } from 'vitest'
import { iosVersion } from './device'

it('pozná verzi iOS a správně ji porovná', () => {
  const ua = (v: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS ${v} like Mac OS X)`
  expect(iosVersion(ua('18_3'))!).toBeLessThan(18.04)
  expect(iosVersion(ua('18_4'))!).toBeGreaterThanOrEqual(18.04)
  expect(iosVersion(ua('18_7'))!).toBeGreaterThan(18.04)
  expect(iosVersion(ua('17_10'))!).toBeLessThan(18.04)
  expect(iosVersion('Windows NT 10.0')).toBeNull()
})
