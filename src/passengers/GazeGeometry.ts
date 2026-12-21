interface Vector { x: number; y: number; z: number }

export function gazeHits(forward: Vector, toward: Vector, angle = 0.24) {
  const length = Math.hypot(forward.x, forward.y, forward.z) * Math.hypot(toward.x, toward.y, toward.z)
  if (length === 0) return false
  return (forward.x * toward.x + forward.y * toward.y + forward.z * toward.z) / length >= Math.cos(angle)
}

export function reflectedGazeHits(gaze: Vector, toMirror: Vector, normal: Vector, toPlayer: Vector) {
  if (!gazeHits(gaze, toMirror, 0.16)) return false
  const length = Math.hypot(normal.x, normal.y, normal.z)
  if (!length) return false
  const n = { x: normal.x / length, y: normal.y / length, z: normal.z / length }
  const dot = gaze.x * n.x + gaze.y * n.y + gaze.z * n.z
  const reflected = { x: gaze.x - 2 * dot * n.x, y: gaze.y - 2 * dot * n.y, z: gaze.z - 2 * dot * n.z }
  return gazeHits(reflected, toPlayer, 0.16)
}
