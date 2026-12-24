export interface BusEvent { id: string; label: string; message: string; duration: number; distraction: boolean }
const events: BusEvent[] = [
  { id: 'selfie', label: '셀카 촬영', message: '셀카 촬영 중! 승객들의 시선이 잠시 분산됩니다.', duration: 7, distraction: true },
  { id: 'wake', label: '깜짝 기상', message: '졸던 승객이 깨어났습니다. 조심하세요!', duration: 6, distraction: false },
  { id: 'brake', label: '급정거', message: '버스가 급정거합니다. 승객들이 균형을 잡고 있습니다.', duration: 5, distraction: true },
]
const argument: BusEvent = { id: 'argument', label: '승객 언쟁', message: '취객과 승객이 실랑이를 벌입니다.', duration: 7, distraction: true }
const hijack: BusEvent = { id: 'hijack', label: '강도가 운전 중', message: '강도가 버스를 장악했습니다. 기사가 바뀌었습니다!', duration: 9, distraction: false }
export class EventSystem {
  current: BusEvent | null = null
  private remaining = 0
  private wait = 14
  private index = 0
  hijacked = false
  update(dt: number, interval: number, elapsed = 0, hasDrunk = false) {
    if (this.current) {
      this.remaining -= dt
      if (this.remaining <= 0) { this.current = null; this.wait = interval }
    } else {
      this.wait -= dt
      if (!this.hijacked && elapsed >= 360) {
        this.hijacked = true
        this.current = hijack
        this.remaining = hijack.duration
      } else if (this.wait <= 0) {
        this.current = hasDrunk && Math.random() < 0.4 ? argument : events[this.index++ % events.length]
        this.remaining = this.current.duration
      }
    }
  }
}

export const MIRROR_CHECK_DURATION = 4.45

export function mirrorPose(elapsed: number) {
  const smooth = (x: number) => {
    const t = Math.max(0, Math.min(1, x))
    return t * t * (3 - 2 * t)
  }
  const lift = elapsed < 1.15 ? smooth((elapsed - 0.25) / 0.9)
    : elapsed <= 3.65 ? 1 : 1 - smooth((elapsed - 3.65) / 0.8)
  return { lift, ready: elapsed >= 1.15 && elapsed <= 3.65 }
}

export class MirrorCheckSystem {
  private untilCheck = 20
  private checkingFor = 0
  get active() { return this.checkingFor > 0 }
  get elapsed() { return this.active ? MIRROR_CHECK_DURATION - this.checkingFor : 0 }
  update(dt: number, pickingSeconds = 0) {
    if (this.active) {
      this.checkingFor = Math.max(0, this.checkingFor - dt)
      if (!this.active) this.untilCheck = 26 + Math.random() * 12
    } else {
      this.untilCheck -= dt * (1 + 0.35 * (1 - Math.exp(-Math.max(0, pickingSeconds) / 240)))
      if (this.untilCheck <= 0) {
        this.checkingFor = MIRROR_CHECK_DURATION
      }
    }
  }
}
