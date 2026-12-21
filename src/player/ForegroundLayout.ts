export function foregroundLayout(aspect: number, height: number, footerHeight: number) {
  const scale = Math.min(1, Math.max(0.55, aspect / 0.85))
  const top = Math.min(-0.42, Math.max(-0.70, -1 + 2 * (footerHeight / height + 0.13)))
  const halfFov = Math.tan(66 * Math.PI / 360)
  return { scale, offsetY: top * halfFov * 0.72 + 0.338 * scale, top }
}
