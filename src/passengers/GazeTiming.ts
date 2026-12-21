export interface AttentionProfile {
  idleSeconds: number
  lookSeconds: number
  chance: number
}

export function createAttention(random = Math.random): AttentionProfile {
  // Attention is sampled independently of appearance and activity.
  return {
    idleSeconds: 22 + random() * 30,
    lookSeconds: 1.5 + random() * 2.6,
    chance: 0.18 + random() * 0.40,
  }
}
export function pickingPressure(pickingSeconds: number) {
  return 1 - Math.exp(-Math.max(0, pickingSeconds) / 55)
}
export function gazeDelay(profile: AttentionProfile, looking: boolean, pickingSeconds: number, random = Math.random) {
  const variation = 0.85 + random() * 0.3
  return looking ? profile.lookSeconds * variation
    : profile.idleSeconds * variation / (1 + 1.35 * pickingPressure(pickingSeconds))
}
export function glanceChance(profile: AttentionProfile, pickingSeconds: number) {
  return profile.chance + (0.96 - profile.chance) * pickingPressure(pickingSeconds)
}
