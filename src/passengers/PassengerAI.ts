import * as THREE from 'three'
import { EYE } from '../scene/BusScene'
import type { Passenger, Persona } from './Passenger'

export type GazeState = 'LookingForward' | 'LookingAtPhone' | 'LookingOutside' | 'Sleeping' | 'LookingAround' | 'LookingAtPlayer' | 'Suspicious'
const behavior: Record<Persona, { idle: GazeState; glance: number; duration: number }> = {
  phone: { idle: 'LookingAtPhone', glance: 0.17, duration: 4.3 },
  window: { idle: 'LookingOutside', glance: 0.22, duration: 3.9 },
  observer: { idle: 'LookingAround', glance: 0.40, duration: 2.7 },
  sleepy: { idle: 'Sleeping', glance: 0.13, duration: 5.1 },
  skeptic: { idle: 'LookingAround', glance: 0.58, duration: 2.5 },
}
function wrap(a: number) { return Math.atan2(Math.sin(a), Math.cos(a)) }
export class PassengerAI {
  state: GazeState
  private remaining: number
  private focus = 0
  private phase = Math.random() * 6
  private passenger: Passenger
  constructor(passenger: Passenger) {
    this.passenger = passenger
    this.state = behavior[passenger.spec.persona].idle
    this.remaining = 1 + Math.random() * 3
  }
  update(dt: number, speed: number, distracted: boolean, time: number, eventId?: string) {
    const p = this.passenger
    const b = behavior[p.spec.persona]
    this.remaining -= dt * speed
    if (distracted) {
      this.state = b.idle
      this.remaining = Math.max(this.remaining, 1)
    }
    if (this.remaining <= 0) {
      if (distracted) this.state = b.idle
      else if (this.state === 'LookingAtPlayer' || this.state === 'Suspicious') this.state = b.idle
      else this.state = Math.random() < b.glance ? 'LookingAtPlayer' : b.idle
      this.remaining = this.state === 'LookingAtPlayer' ? 1.7 + Math.random() * 1.6 : b.duration * (0.7 + Math.random() * 0.6)
    }
    if (eventId === 'wake' && p.spec.persona === 'sleepy') this.state = 'LookingAtPlayer'
    if (eventId === 'selfie' && p.spec.persona === 'phone') this.state = 'LookingAtPhone'
    p.phone.rotation.x = eventId === 'selfie' ? -0.8 : 0
    const worldYaw = Math.atan2(EYE.x - p.root.position.x, EYE.z - p.root.position.z)
    let yaw = 0, pitch = 0
    if (this.state === 'LookingAtPlayer' || this.state === 'Suspicious') {
      yaw = Math.max(-1.75, Math.min(1.75, wrap(worldYaw - p.spec.yaw)))
      pitch = -0.04
    } else if (this.state === 'LookingAtPhone') pitch = 0.40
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
    const watching = inCone && distance < 12 && (this.state === 'LookingAtPlayer' || this.state === 'Suspicious')
    this.focus = watching ? this.focus + dt : 0
    return watching && this.focus > 0.32 ? Math.max(0.35, 1 - distance / 18) : 0
  }
}
