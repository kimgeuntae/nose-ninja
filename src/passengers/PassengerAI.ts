import * as THREE from 'three'
import { EYE } from '../scene/BusScene'
import type { Passenger, Persona } from './Passenger'
import { createAttention, gazeDelay, glanceChance, pickingPressure, type AttentionProfile } from './GazeTiming'
import { gazeHits } from './GazeGeometry'
import { poleBlocksSight } from '../scene/BusPoles'
import { SleepCycle } from './SleepCycle'
import { FaceReaction } from './FaceReaction'

export type GazeState = 'LookingForward' | 'LookingAtPhone' | 'LookingAtBook' | 'LookingOutside' | 'Sleeping' | 'LookingAround' | 'LookingAtPlayer' | 'Suspicious' | 'Stunned'
const idleState: Record<Persona, GazeState> = {
  phone: 'LookingAtPhone', book: 'LookingAtBook', window: 'LookingOutside', observer: 'LookingForward',
  sleepy: 'LookingForward', skeptic: 'LookingAround',
}
function wrap(a: number) { return Math.atan2(Math.sin(a), Math.cos(a)) }
export class PassengerAI {
  state: GazeState
  private remaining: number
  private attention: AttentionProfile = createAttention()
  private phase = Math.random() * 6
  private lastPressureScale = 1
  private sleep = new SleepCycle()
  private reaction = new FaceReaction()
  private stunRemaining = 0
  reactToFaceHit() {
    if (this.stunned) return
    this.sleep.update(0, false, true)
    this.reaction.start()
    this.state = 'LookingAtPlayer'
  }
  tickReaction(dt: number) {
    if (!this.reaction.active) return false
    const p = this.passenger
    p.setSleeping(false)
    p.setStunned(false)
    p.setLean(0)
    p.flinch(this.reaction.flinch)
    const worldYaw = Math.atan2(EYE.x - p.root.position.x, EYE.z - p.root.position.z)
    const yaw = Math.max(-1.9, Math.min(1.9, wrap(worldYaw - p.root.rotation.y)))
    const blend = 1 - Math.exp(-dt * 18)
    p.head.rotation.y += (yaw - p.head.rotation.y) * blend
    p.head.rotation.x += (-0.04 - 0.25 * this.reaction.flinch - p.head.rotation.x) * blend
    p.aimEyesAt(EYE, 0.7, 0.3, blend)
    this.reaction.update(dt)
    if (!this.reaction.active) {
      this.state = idleState[p.spec.persona]
      this.remaining = 8 + Math.random() * 12
    }
    return true
  }
  get stunned() { return this.stunRemaining > 0 }
  stunFor(seconds: number) {
    this.reaction.clear()
    this.stunRemaining = Math.max(this.stunRemaining, seconds)
    this.sleep.update(0, false, true)
    this.state = 'Stunned'
  }
  private lean = 0
  private leanSide = 0
  private passenger: Passenger
  constructor(passenger: Passenger) {
    this.passenger = passenger
    this.state = idleState[passenger.spec.persona]
    this.remaining = gazeDelay(this.attention, false, 0) * (0.65 + Math.random() * 0.35)
  }
  sleepFor(seconds: number) { this.sleep.sleepFor(seconds) }
  wake() { this.sleep.update(0, false, true) }
  tickStun(dt: number, time: number) {
    if (!this.stunned) return false
    this.stunRemaining = Math.max(0, this.stunRemaining - dt)
    const p = this.passenger
    p.setStunned(true, time)
    p.setLean(0)
    p.head.rotation.x = 1.05 + Math.sin(time * 2 + this.phase) * 0.035
    p.head.rotation.y = Math.sin(time * 2 + this.phase) * 0.06
    p.aimEyes(0, 0)
    return true
  }
  update(dt: number, pickingSeconds: number, distracted: boolean, time: number, eventId?: string) {
    const p = this.passenger
    const idle = idleState[p.spec.persona]
    if (this.tickStun(dt, time)) return false
    p.setStunned(false)
    if (this.tickReaction(dt)) return this.canSeePlayer()
    p.flinch(0)
    if (this.state === 'Stunned') {
      this.state = idle
      this.remaining = 8 + Math.random() * 12
    }
    const wasSleeping = this.sleep.sleeping
    const sleeping = this.sleep.update(dt, p.spec.pose === 'seated', eventId === 'wake')
    if (sleeping) {
      this.state = 'Sleeping'
      p.setLean(0)
      p.setSleeping(true, time, this.phase)
      const blend = 1 - Math.exp(-dt * 4)
      const nod = 0.52 + 0.17 * Math.sin(time * 1.7 + this.phase) + 0.06 * Math.sin(time * 3.4 + this.phase)
      p.head.rotation.x += (nod - p.head.rotation.x) * blend
      p.head.rotation.y += (0.12 * Math.sin(time + this.phase) - p.head.rotation.y) * blend
      p.aimEyes(0, 0.16, 0.23, 0.16, blend)
      return false
    }
    p.setSleeping(false)
    if (wasSleeping || this.state === 'Sleeping') {
      this.state = idle
      this.remaining = 8 + Math.random() * 12
    }
    const pressureScale = 1 + 1.35 * pickingPressure(pickingSeconds)
    if (this.state !== 'LookingAtPlayer' && this.state !== 'Suspicious')
      this.remaining *= this.lastPressureScale / pressureScale
    this.lastPressureScale = pressureScale
    this.remaining -= dt
    if (distracted) {
      this.state = idle
      this.remaining = Math.max(this.remaining, 2)
    } else if (this.remaining <= 0) {
      const wasLooking = this.state === 'LookingAtPlayer' || this.state === 'Suspicious'
      this.state = !wasLooking && Math.random() < glanceChance(this.attention, pickingSeconds) ? 'LookingAtPlayer' : idle
      this.remaining = gazeDelay(this.attention, this.state === 'LookingAtPlayer', pickingSeconds)
    }
    const effective = this.state
    if (eventId === 'selfie' && p.spec.persona === 'phone') this.state = 'LookingAtPhone'
    p.phone.rotation.x = eventId === 'selfie' ? -0.8 : 0
    const wantsLook = effective === 'LookingAtPlayer' || effective === 'Suspicious'
    p.setLean(0)
    const headPosition = () => p.head.getWorldPosition(new THREE.Vector3())
    if (wantsLook && poleBlocksSight(headPosition(), EYE)) {
      // Test both sides of the pole and keep the chosen side during the glance.
      if (!this.leanSide) {
        p.setLean(1)
        const rightClear = !poleBlocksSight(headPosition(), EYE)
        p.setLean(-1)
        const leftClear = !poleBlocksSight(headPosition(), EYE)
        this.leanSide = rightClear && !leftClear ? 1 : leftClear && !rightClear ? -1 : (this.phase < 3 ? 1 : -1)
      }
    } else this.leanSide = 0
    const leanTarget = wantsLook ? this.leanSide : 0
    this.lean += (leanTarget - this.lean) * (1 - Math.exp(-dt * 5))
    p.setLean(this.lean)
    const worldYaw = Math.atan2(EYE.x - p.root.position.x, EYE.z - p.root.position.z)
    let yaw = 0, pitch = 0
    if (effective === 'LookingAtPlayer' || effective === 'Suspicious') {
      yaw = Math.max(-1.75, Math.min(1.75, wrap(worldYaw - p.spec.yaw)))
      pitch = -0.04
    } else if (effective === 'LookingAtPhone' || effective === 'LookingAtBook') pitch = 0.40
    else if (this.state === 'Sleeping') { pitch = 0.30 + 0.08 * Math.sin(time * 1.8 + this.phase); yaw = 0.35 }
    else if (this.state === 'LookingOutside') yaw = p.spec.x > 0 ? -0.85 : 0.85
    else if (this.state === 'LookingAround') yaw = 0.7 * Math.sin(time * 0.75 + this.phase)
    const f = 1 - Math.exp(-dt * 5)
    p.head.rotation.y += (yaw - p.head.rotation.y) * f
    p.head.rotation.x += (pitch - p.head.rotation.x) * f
    if (effective === 'LookingAtPlayer' || effective === 'Suspicious') p.aimEyesAt(EYE)
    else p.aimEyes(0, effective === 'LookingAtPhone' || effective === 'LookingAtBook' ? 0.12 : 0)
    return effective !== 'Sleeping' && this.canSeePlayer()
  }

  canSeeTarget(target: THREE.Vector3) {
    if (this.stunned || this.state === 'Stunned' || this.state === 'Sleeping') return false
    const p = this.passenger
    const pos = p.head.getWorldPosition(new THREE.Vector3())
    const toward = target.clone().sub(pos)
    return toward.length() < 12 && !poleBlocksSight(pos, target) && gazeHits(p.gazeDirection(), toward)
  }

  canSeePlayer() { return this.canSeeTarget(EYE) }
}
