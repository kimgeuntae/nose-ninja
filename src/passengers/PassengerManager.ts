import * as THREE from 'three'
import { BusScene, initialSpecs } from '../scene/BusScene'
import type { Passenger, PassengerSpec } from './Passenger'
import { PassengerAI } from './PassengerAI'

interface Rider {
  passenger: Passenger
  ai: PassengerAI
  arrival?: { from: THREE.Vector3; elapsed: number }
  exit?: { from: THREE.Vector3; elapsed: number }
}
const slots = [
  { x: 1.48, z: -3.2, yaw: -1.1, pose: 'seated' },
  { x: -1.48, z: -1.7, yaw: 1.05, pose: 'seated' },
  { x: 0.58, z: -4.5, yaw: -0.5, pose: 'standing' },
  { x: 1.48, z: -4.65, yaw: -1.1, pose: 'seated' },
  { x: -0.52, z: -1.8, yaw: 0.5, pose: 'standing' },
] as const
const variants = [
  { skin: '#e0a27b', coat: '#77638a', hair: '#544039', persona: 'skeptic', style: 2 },
  { skin: '#a96e50', coat: '#5c8279', hair: '#302820', persona: 'phone', style: 0 },
  { skin: '#d59870', coat: '#b66c4b', hair: '#493126', persona: 'observer', style: 1 },
  { skin: '#c58d69', coat: '#557396', hair: '#382d26', persona: 'window', style: 2 },
  { skin: '#e2ab82', coat: '#8c7858', hair: '#a3917c', persona: 'sleepy', style: 1 },
] as const
export class PassengerManager {
  private riders: Rider[] = []
  private nextArrival = 22
  private nextExit = 65
  private variant = 0
  constructor(private bus: BusScene) { this.reset() }
  reset() {
    for (const p of this.bus.passengers) this.bus.scene.remove(p.root)
    this.bus.passengers.length = 0
    this.riders = initialSpecs.map(spec => this.create(spec))
    this.nextArrival = 22
    this.nextExit = 65
    this.variant = 0
  }
  private create(spec: PassengerSpec): Rider {
    const passenger = this.bus.addPassenger(spec)
    return { passenger, ai: new PassengerAI(passenger) }
  }
  update(dt: number, time: number, capacity: number, speed: number, eventId?: string) {
    if (time >= this.nextArrival && this.riders.length < capacity) {
      const slot = slots.find(s => !this.riders.some(r => Math.abs(r.passenger.spec.x - s.x) < 0.1 && Math.abs(r.passenger.spec.z - s.z) < 0.1))
      if (slot) {
        const v = variants[this.variant++ % variants.length]
        const rider = this.create({ ...slot, ...v })
        const from = new THREE.Vector3(1.85, 0, -6.55)
        rider.arrival = { from, elapsed: 0 }
        rider.passenger.root.position.copy(from)
        this.riders.push(rider)
      }
      this.nextArrival = time + 20
    }
    if (time >= this.nextExit && this.riders.length > 5) {
      const rider = this.riders.find(r => !r.arrival && !r.exit && !initialSpecs.includes(r.passenger.spec))
      if (rider) rider.exit = { from: rider.passenger.root.position.clone(), elapsed: 0 }
      this.nextExit = time + 45
    }
    let watcher: string | null = null
    for (const r of [...this.riders]) {
      const p = r.passenger
      if (r.arrival || r.exit) {
        const movement = r.arrival ?? r.exit!
        movement.elapsed += dt
        const t = Math.min(1, movement.elapsed / 4)
        const end = r.arrival ? new THREE.Vector3(p.spec.x, 0, p.spec.z) : new THREE.Vector3(1.9, 0, -6.6)
        const mid = new THREE.Vector3(0, 0, r.arrival ? -6.2 : p.spec.z - 0.4)
        if (t < 0.35) p.root.position.lerpVectors(movement.from, mid, t / 0.35)
        else p.root.position.lerpVectors(mid, end, (t - 0.35) / 0.65)
        const direction = (t < 0.35 ? mid : end).clone().sub(p.root.position)
        if (direction.lengthSq() > 0.001) p.root.rotation.y = Math.atan2(direction.x, direction.z)
        if (t >= 1) {
          if (r.exit) {
            this.bus.scene.remove(p.root)
            this.bus.passengers.splice(this.bus.passengers.indexOf(p), 1)
            this.riders.splice(this.riders.indexOf(r), 1)
          } else {
            r.arrival = undefined
            p.root.rotation.y = p.spec.yaw
          }
        }
      } else {
        p.root.rotation.y = p.spec.yaw
        if (r.ai.update(dt, speed, eventId === 'selfie' || eventId === 'brake', time, eventId)) watcher = p.spec.persona
        p.body.rotation.z = eventId === 'brake' ? 0.13 : 0
      }
    }
    return watcher
  }
}
