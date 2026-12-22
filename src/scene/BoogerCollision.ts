import * as THREE from 'three'
import type { Passenger } from '../passengers/Passenger'

export interface BoogerHit { passenger: Passenger; t: number }

export function passengerHit(passenger: Passenger, from: THREE.Vector3, to: THREE.Vector3): BoogerHit | undefined {
  const delta = to.clone().sub(from)
  const length = delta.lengthSq()
  if (!length) return undefined
  const head = passenger.head.getWorldPosition(new THREE.Vector3())
  const chest = head.clone().add(new THREE.Vector3(0, -0.40, 0))
  let first = Infinity
  for (const [center, radius] of [[head, 0.29], [chest, 0.34]] as const) {
    const offset = from.clone().sub(center)
    const b = offset.dot(delta)
    const c = offset.lengthSq() - radius * radius
    const discriminant = b * b - length * c
    if (discriminant < 0) continue
    const t = c <= 0 ? 0 : (-b - Math.sqrt(discriminant)) / length
    if (t >= 0 && t <= 1) first = Math.min(first, t)
  }
  return Number.isFinite(first) ? { passenger, t: first } : undefined
}
