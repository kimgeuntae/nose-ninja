export interface AttentionProfile {
  idleSeconds: number
  lookSeconds: number
  chance: number
}

export function createAttention(random = Math.random): AttentionProfile {
  // Attention is sampled independently of appearance and activity.
  return {
    idleSeconds: 32 + random() * 26,
    lookSeconds: 1.5 + random() * 2.6,
    chance: 0.10 + random() * 0.20,
  }
}
export function pickingPressure(pickingSeconds: number) {
  return 1 - Math.exp(-Math.max(0, pickingSeconds) / 240)
}
export function attentionRate(pickingSeconds: number) {
  return 1 + 0.5 * pickingPressure(pickingSeconds)
}
export function gazeDelay(profile: AttentionProfile, looking: boolean, pickingSeconds: number, random = Math.random) {
  const variation = 0.85 + random() * 0.3
  return looking ? profile.lookSeconds * variation
    : profile.idleSeconds * variation / attentionRate(pickingSeconds)
}
export function glanceChance(profile: AttentionProfile, pickingSeconds: number) {
  return profile.chance + 0.20 * pickingPressure(pickingSeconds)
}
