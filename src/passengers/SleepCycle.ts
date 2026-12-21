export class SleepCycle {
  private remaining = 0
  private nextNap: number
  private random: () => number
  constructor(random = Math.random) { this.random = random; this.nextNap = 50 + random() * 100 }
  get sleeping() { return this.remaining > 0 }
  sleepFor(seconds: number) { this.remaining = Math.max(0, seconds) }
  update(dt: number, seated: boolean, wake: boolean) {
    if (!seated || wake) {
      if (this.sleeping) this.nextNap = 50 + this.random() * 100
      this.remaining = 0
      return false
    }
    if (this.sleeping) {
      this.remaining = Math.max(0, this.remaining - dt)
      if (!this.sleeping) this.nextNap = 50 + this.random() * 100
    } else {
      this.nextNap -= dt
      if (this.nextNap <= 0) this.sleepFor(14 + this.random() * 24)
    }
    return this.sleeping
  }
}
