export const busPoles = [-1, 1].flatMap(side => [-5.6, -2, 1.7, 5.1].map(z => ({ x: side * 0.92, z })))

interface Point { x: number; y: number; z: number }

export function poleBlocksSight(from: Point, to: Point, margin = 0.035) {
  const dx = to.x - from.x, dz = to.z - from.z
  const lengthSquared = dx * dx + dz * dz
  if (lengthSquared === 0) return false
  return busPoles.some(pole => {
    const t = ((pole.x - from.x) * dx + (pole.z - from.z) * dz) / lengthSquared
    if (t <= 0 || t >= 1) return false
    const y = from.y + (to.y - from.y) * t
    return y >= 0.06 && y <= 2.75 && Math.hypot(from.x + dx * t - pole.x, from.z + dz * t - pole.z) < 0.033 + margin
  })
}

export const busHandles = [-1, 1].flatMap(side =>
  Array.from({ length: 10 }, (_, i) => ({ x: side * 0.91, y: 2.15, z: -5.8 + i * 1.15 })))
