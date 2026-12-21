export class PickingMotion {
  amount = 0
  private touching = false

  get contact() { return this.touching }

  update(dt: number, requested: boolean, urgent: boolean) {
    const speed = requested ? 3.8 : urgent ? 11 : 4.5
    this.amount += ((requested ? 1 : 0) - this.amount) * Math.min(1, dt * speed)
    // The fingertip reaches the nostril near the end of the upward motion.
    // Keep contact until it leaves the nostril to avoid flicker at the boundary.
    this.touching = this.amount >= (this.touching ? 0.84 : 0.90)
    return this.amount
  }
}
