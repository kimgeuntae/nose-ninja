export interface Point3 { x: number; y: number; z: number }
export const CHARGE_SECONDS = 1.5
export const FLICK_GRAVITY = 4

export function flickSpeed(power: number) {
  return 4.5 + 17.5 * Math.max(0, Math.min(1, power))
}

export function flickPoint(origin: Point3, direction: Point3, power: number, time: number): Point3 {
  const distance = flickSpeed(power) * time
  return {
    x: origin.x + direction.x * distance,
    y: origin.y + direction.y * distance - 0.5 * FLICK_GRAVITY * time * time,
    z: origin.z + direction.z * distance,
  }
}
