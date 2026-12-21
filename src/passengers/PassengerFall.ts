export const FALL_DURATION = 1.8

export function fallAngle(time: number) {
  const smooth = (x: number) => {
    const t = Math.max(0, Math.min(1, x))
    return t * t * (3 - 2 * t)
  }
  const fall = smooth(time / 0.42)
  const recover = 1 - smooth((time - 0.70) / (FALL_DURATION - 0.70))
  return 1.50 * fall * recover
}
