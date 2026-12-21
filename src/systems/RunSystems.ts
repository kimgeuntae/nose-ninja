export interface BestRecords { picking: number; longest: number; survival: number }
export interface RunStats {
  picking: number
  survival: number
  sessions: number
  longest: number
  current: number
}
export const emptyBest = (): BestRecords => ({ picking: 0, longest: 0, survival: 0 })

export class PickingTimeSystem {
  stats: RunStats = { picking: 0, survival: 0, sessions: 0, longest: 0, current: 0 }
  private wasPicking = false
  update(dt: number, picking: boolean) {
    const s = this.stats
    s.survival += dt
    if (picking) {
      if (!this.wasPicking) s.sessions++
      s.picking += dt
      s.current += dt
      s.longest = Math.max(s.longest, s.current)
    } else s.current = 0
    this.wasPicking = picking
  }
}
export class SuspicionSystem {
  value = 0
  update(dt: number, picking: boolean, watchers: number) {
    const rate = picking && watchers > 0 ? 12 * watchers ** 1.32 : picking ? -2 : -17
    this.value = Math.max(0, Math.min(100, this.value + rate * dt))
    return this.value >= 100
  }
}
export function difficulty(seconds: number) {
  const stage = Math.min(5, Math.floor(seconds / 60))
  return { stage, speed: 1 + stage * 0.18, capacity: Math.min(10, 5 + stage), eventInterval: Math.max(9, 28 - stage * 3) }
}
export function mergeBest(previous: BestRecords, run: RunStats): BestRecords {
  return { picking: Math.max(previous.picking, run.picking), longest: Math.max(previous.longest, run.longest), survival: Math.max(previous.survival, run.survival) }
}
export function readBest(): BestRecords {
  try {
    const data = JSON.parse(localStorage.getItem('nose-ninja-best-v1') || '{}')
    const valid = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0
    return { picking: valid(data.picking), longest: valid(data.longest), survival: valid(data.survival) }
  } catch { return emptyBest() }
}
export function saveBest(best: BestRecords) {
  try { localStorage.setItem('nose-ninja-best-v1', JSON.stringify(best)) } catch { /* Storage may be unavailable. */ }
}
export function formatTime(seconds: number) {
  const tenths = Math.floor(Math.max(0, seconds) * 10)
  return `${String(Math.floor(tenths / 600)).padStart(2, '0')}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`
}
