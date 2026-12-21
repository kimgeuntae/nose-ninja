export interface BestRecords { picking: number }
export interface RunStats { picking: number; elapsed: number }

export class PickingTimeSystem {
  stats: RunStats = { picking: 0, elapsed: 0 }
  update(dt: number, picking: boolean) {
    this.stats.elapsed += dt
    if (picking) this.stats.picking += dt
  }
}
export function difficulty(seconds: number) {
  const stage = Math.min(5, Math.floor(seconds / 60))
  return { stage, speed: 1 + stage * 0.18, capacity: Math.min(15, 9 + stage * 2), eventInterval: Math.max(9, 28 - stage * 3) }
}
export function caughtPicking(picking: boolean, passengerWatching: boolean, mirrorWatching: boolean) {
  return picking && (passengerWatching || mirrorWatching)
}
export function mergeBest(previous: BestRecords, run: RunStats): BestRecords {
  return { picking: Math.max(previous.picking, run.picking) }
}
export function readBest(): BestRecords {
  try {
    const data = JSON.parse(localStorage.getItem('nose-ninja-best-v1') || '{}')
    return { picking: typeof data.picking === 'number' && Number.isFinite(data.picking) && data.picking >= 0 ? data.picking : 0 }
  } catch { return { picking: 0 } }
}
export function saveBest(best: BestRecords) {
  try { localStorage.setItem('nose-ninja-best-v1', JSON.stringify(best)) } catch { /* Storage may be unavailable. */ }
}
export function formatTime(seconds: number) {
  const tenths = Math.floor(Math.max(0, seconds) * 10)
  return `${String(Math.floor(tenths / 600)).padStart(2, '0')}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`
}
