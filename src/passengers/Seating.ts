export interface Place {
  id: string
  x: number
  z: number
  yaw: number
  pose: 'seated' | 'standing'
}

export const seatPlaces: Place[] = [-4.65, -3.2, -1.7, -0.25, 1.2, 3.05].flatMap(z =>
  ([-1, 1] as const).filter(side => !(side === 1 && z === 3.05)).map(side => ({
    id: `seat-${side}-${z}`, x: side * 1.48, z, yaw: side === -1 ? 1.05 : -1.1, pose: 'seated' as const,
  })),
)
export const standingPlaces: Place[] = [
  { id: 'stand-1', x: 0.56, z: -4.5, yaw: -0.5, pose: 'standing' },
  { id: 'stand-2', x: -0.56, z: -2.1, yaw: 0.5, pose: 'standing' },
  { id: 'stand-3', x: 0.56, z: 0.1, yaw: -0.5, pose: 'standing' },
  { id: 'stand-4', x: -0.56, z: 2.1, yaw: 0.5, pose: 'standing' },
]
export function allocatePlace(occupied: ReadonlySet<string>): Place | undefined {
  return [...seatPlaces, ...standingPlaces].find(place => !occupied.has(place.id))
}
