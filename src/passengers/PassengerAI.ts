import * as THREE from 'three'
import { EYE } from '../scene/BusScene'
import type { Passenger, Persona } from './Passenger'
import { gazeDelay, glanceChance, pickingPressure } from './GazeTiming'

export type GazeState = 'LookingForward' | 'LookingAtPhone' | 'LookingAtBook' | 'LookingOutside' | 'Sleeping' | 'LookingAround' | 'LookingAtPlayer' | 'Suspicious'
const idleState: Record<Persona, GazeState> = {
  phone: 'LookingAtPhone', book: 'LookingAtBook', window: 'LookingOutside', observer: 'LookingForward',
  sleepy: 'Sleeping', skeptic: 'LookingAround',
}
function wrap(a: number) { return Math.atan2(Math.sin(a), Math.cos(a)) }
export class PassengerAI {
  state: GazeState
  private remaining: number
  private phase = Math.random() * 6
  private lastPressureScale = 1
  private passenger: Passenger
  constructor(passenger: Passenger) {
    this.passenger = passenger
    this.state = idleState[passenger.spec.persona]
    this.remaining = gazeDelay(passenger.spec.persona, false, 0) * (0.65 + Math.random() * 0.35)
  }
  update(dt: number, pickingSeconds: number, distracted: boolean, time: number, eventId?: string) {
    const p = this.passenger
    const idle = idleState[p.spec.persona]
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
      this.state = !wasLooking && Math.random() < glanceChance(p.spec.persona, pickingSeconds) ? 'LookingAtPlayer' : idle
      this.remaining = gazeDelay(p.spec.persona, this.state === 'LookingAtPlayer', pickingSeconds)
    }
    const effective = eventId === 'wake' && p.spec.persona === 'sleepy' ? (pickingSeconds > 25 ? 'LookingAtPlayer' : 'LookingForward') : this.state
    if (eventId === 'selfie' && p.spec.persona === 'phone') this.state = 'LookingAtPhone'
    p.phone.rotation.x = eventId === 'selfie' ? -0.8 : 0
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
    // Calculate gaze in world space independently of the camera and input.
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(p.head.getWorldQuaternion(new THREE.Quaternion()))
    const pos = p.head.getWorldPosition(new THREE.Vector3())
    const toEye = EYE.clone().sub(pos)
    const distance = toEye.length()
    const inCone = forward.dot(toEye.normalize()) > Math.cos(0.54)
    return inCone && distance < 12 && (effective === 'LookingAtPlayer' || effective === 'Suspicious')
  }
}
