export const STARTLE_DURATION = 0.22

export function isFacePoint(point: { x: number; y: number; z: number }) {
  return Math.abs(point.x) <= 0.17 && point.y >= -0.15 && point.y <= 0.10 && point.z >= 0.11
}

// A brief flinch is followed by a full one-to-two-second glare.
export class FaceReaction {
  private remaining = 0
  private flinchRemaining = 0
  start(random = Math.random()) {
    this.flinchRemaining = STARTLE_DURATION
    this.remaining = STARTLE_DURATION + 1 + Math.max(0, Math.min(1, random))
  }
  clear() { this.remaining = 0; this.flinchRemaining = 0 }
  get active() { return this.remaining > 0 }
  get flinch() { return Math.max(0, Math.min(1, this.flinchRemaining / STARTLE_DURATION)) }
  update(dt: number) {
    this.remaining = Math.max(0, this.remaining - dt)
    this.flinchRemaining = Math.max(0, this.flinchRemaining - dt)
  }
}
