import type { Persona } from './Passenger'

const ranges: Record<Persona, { idle: [number, number]; look: [number, number]; chance: number }> = {
  phone: { idle: [30, 48], look: [1.4, 2.5], chance: 0.28 },
  book: { idle: [34, 55], look: [1.6, 2.8], chance: 0.22 },
  window: { idle: [25, 42], look: [1.8, 3.2], chance: 0.35 },
  observer: { idle: [23, 38], look: [2.0, 3.7], chance: 0.42 },
  sleepy: { idle: [38, 60], look: [1.2, 2.4], chance: 0.18 },
  skeptic: { idle: [21, 34], look: [2.2, 4.1], chance: 0.48 },
}
export function pickingPressure(pickingSeconds: number) {
  return 1 - Math.exp(-Math.max(0, pickingSeconds) / 55)
}
export function gazeDelay(persona: Persona, looking: boolean, pickingSeconds: number, random = Math.random) {
  const [min, max] = looking ? ranges[persona].look : ranges[persona].idle
  const duration = min + (max - min) * random()
  return looking ? duration : duration / (1 + 1.35 * pickingPressure(pickingSeconds))
}
export function glanceChance(persona: Persona, pickingSeconds: number) {
  const base = ranges[persona].chance
  return base + (0.96 - base) * pickingPressure(pickingSeconds)
}
