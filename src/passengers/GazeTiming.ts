import type { Persona } from './Passenger'

const ranges: Record<Persona, { idle: [number, number]; look: [number, number]; chance: number }> = {
  phone: { idle: [13, 20], look: [1.4, 2.5], chance: 0.72 },
  window: { idle: [11, 18], look: [1.8, 3.2], chance: 0.78 },
  observer: { idle: [9, 15], look: [2.0, 4.0], chance: 0.90 },
  sleepy: { idle: [15, 23], look: [1.2, 2.4], chance: 0.68 },
  skeptic: { idle: [8, 13], look: [2.4, 4.8], chance: 0.96 },
}
export function gazeDelay(persona: Persona, looking: boolean, speed: number, random = Math.random) {
  const [min, max] = looking ? ranges[persona].look : ranges[persona].idle
  const duration = min + (max - min) * random()
  return looking ? duration : Math.max(5.5, duration / speed)
}
export function glanceChance(persona: Persona, speed: number) {
  return Math.min(1, ranges[persona].chance + (speed - 1) * 0.08)
}
