import * as THREE from 'three'
import { BusScene, initialSpecs } from '../scene/BusScene'
import type { Passenger, PassengerSpec } from './Passenger'
import { PassengerAI } from './PassengerAI'
import { allocatePlace, seatPlaces, type Place } from './Seating'

type Motion = 'stationary' | 'walking' | 'sitting' | 'standing-up'
interface Rider {
  passenger: Passenger
  ai: PassengerAI
  place: Place
  motion: Motion
  path: THREE.Vector3[]
  pose: number
  leaving: boolean
}
const variants = [
  { skin: '#e0a27b', coat: '#77638a', hair: '#544039', persona: 'skeptic', style: 2 },
  { skin: '#a96e50', coat: '#5c8279', hair: '#302820', persona: 'phone', style: 0 },
  { skin: '#d59870', coat: '#b66c4b', hair: '#493126', persona: 'observer', style: 1 },
  { skin: '#c58d69', coat: '#557396', hair: '#382d26', persona: 'book', style: 2 },
  { skin: '#e2ab82', coat: '#8c7858', hair: '#a3917c', persona: 'sleepy', style: 1 },
] as const
const point = (x: number, z: number) => new THREE.Vector3(x, 0, z)
function turn(current: number, target: number, dt: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * Math.min(1, dt * 7)
}

export class PassengerManager {
  private riders: Rider[] = []
  private nextArrival = 8
  private nextExit = 40
  private variant = 0
  constructor(private bus: BusScene) { this.reset() }
  reset() {
    for (const p of this.bus.passengers) this.bus.scene.remove(p.root)
    this.bus.passengers.length = 0
    this.riders = initialSpecs.map(spec => {
      const place = seatPlaces.find(s => s.x === spec.x && s.z === spec.z)!
      return this.create(spec, place, true)
    })
    this.nextArrival = 8
    this.nextExit = 40
    this.variant = 0
  }
  private create(spec: PassengerSpec, place: Place, alreadyAboard: boolean): Rider {
    const passenger = this.bus.addPassenger(spec)
    const rider: Rider = {
      passenger, ai: new PassengerAI(passenger), place, motion: alreadyAboard ? 'stationary' : 'walking',
      path: [], pose: alreadyAboard && place.pose === 'seated' ? 1 : 0, leaving: false,
    }
    if (!alreadyAboard) {
      const doorZ = -6.12
      passenger.root.position.copy(point(2.65, doorZ))
      passenger.root.rotation.y = -Math.PI / 2
      rider.path = [point(0, doorZ), point(0, place.z), point(place.x, place.z)]
      passenger.setPose(0, 0)
    }
    return rider
  }
  private reserve() {
    return allocatePlace(new Set(this.riders.map(r => r.place.id)))
  }
  private assignWaitingRiders() {
    for (const rider of this.riders) {
      if (rider.leaving || rider.motion !== 'stationary' || rider.place.pose !== 'standing') continue
      const place = this.reserve()
      if (!place || place.pose !== 'seated') return
      rider.place = place
      Object.assign(rider.passenger.spec, { x: place.x, z: place.z, yaw: place.yaw, pose: place.pose })
      rider.path = [point(0, rider.passenger.root.position.z), point(0, place.z), point(place.x, place.z)]
      rider.motion = 'walking'
    }
  }
  get doors() {
    const near = (z: number) => this.riders.some(r => r.motion === 'walking' &&
      r.passenger.root.position.x > 1.15 && Math.abs(r.passenger.root.position.z - z) < 0.65)
    return { front: near(-6.12), rear: near(2.96) }
  }
  update(dt: number, time: number, capacity: number, pickingSeconds: number, eventId?: string) {
    if (time >= this.nextArrival && this.riders.length < capacity) {
      const place = this.reserve()
      if (place) {
        const index = this.variant++
        const spec = { ...place, ...variants[index % variants.length] }
        this.riders.push(this.create(spec, place, false))
      }
      this.nextArrival = time + Math.max(5, 12 - Math.floor(time / 60))
    }
    if (time >= this.nextExit && this.riders.length > 3) {
      const rider = this.riders.find(r => r.motion === 'stationary' && !r.leaving)
      if (rider) {
        rider.leaving = true
        rider.motion = 'standing-up'
      }
      this.nextExit = time + Math.max(15, 45 - Math.floor(time / 60) * 5)
    }
    let watcher: Passenger | null = null
    for (const r of [...this.riders]) {
      const p = r.passenger
      const moving = r.motion !== 'stationary'
      if (moving) {
        const blend = 1 - Math.exp(-dt * 6)
        p.head.rotation.x *= 1 - blend
        p.head.rotation.y *= 1 - blend
        p.aimEyes(0, 0, 0.23, 0.16, blend)
      }
      if (r.motion === 'standing-up') {
        r.pose = Math.max(0, r.pose - dt * 1.3)
        p.setPose(r.pose)
        if (r.pose === 0) {
          const doorZ = 2.96
          r.path = [point(0, p.root.position.z), point(0, doorZ), point(2.65, doorZ)]
          r.motion = 'walking'
        }
      } else if (r.motion === 'walking') {
        const target = r.path[0]
        if (!target) { r.motion = 'sitting'; continue }
        const delta = target.clone().sub(p.root.position)
        const distance = delta.length()
        const step = dt * 1.45
        if (distance <= step) {
          p.root.position.copy(target)
          r.path.shift()
          if (!r.path.length) {
            if (r.leaving) {
              this.bus.scene.remove(p.root)
              this.bus.passengers.splice(this.bus.passengers.indexOf(p), 1)
              this.riders.splice(this.riders.indexOf(r), 1)
              continue
            }
            r.motion = 'sitting'
          }
        } else {
          p.root.position.addScaledVector(delta, step / distance)
          p.root.rotation.y = turn(p.root.rotation.y, Math.atan2(delta.x, delta.z), dt)
        }
        p.setPose(0, time * 9)
      } else if (r.motion === 'sitting') {
        p.root.rotation.y = turn(p.root.rotation.y, r.place.yaw, dt)
        r.pose = r.place.pose === 'seated' ? Math.min(1, r.pose + dt * 1.3) : 0
        p.setPose(r.pose)
        if (r.pose === 1 || r.place.pose === 'standing') {
          p.root.rotation.y = r.place.yaw
          r.motion = 'stationary'
        }
      } else {
        p.setPose(r.pose)
        p.root.rotation.y = r.place.yaw
        if (r.ai.update(dt, pickingSeconds, eventId === 'selfie' || eventId === 'brake', time, eventId)) watcher = p
        p.body.rotation.z = eventId === 'brake' ? 0.13 : 0
      }
      if (moving && r.ai.canSeePlayer()) watcher = p
    }
    this.assignWaitingRiders()
    return watcher
  }
}
