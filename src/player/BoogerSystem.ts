export const EVIDENCE_LEVEL = 0.45
export const FLICK_LEVEL = 0.75

export class BoogerSystem {
  level = 0
  get visibleEvidence() { return this.level >= EVIDENCE_LEVEL }
  get canFlick() { return this.level >= FLICK_LEVEL }

  update(dt: number, picking: boolean) {
    if (picking) this.level = Math.min(1, this.level + dt / 22)
  }

  clear() { this.level = 0 }
  eat() {
    if (this.level <= 0) return false
    this.clear()
    return true
  }
  flick() {
    if (this.level <= 0) return false
    this.clear()
    return true
  }
}
