import * as THREE from 'three'
import { BusScene, EYE } from '../scene/BusScene'
import { poleBlocksSight } from '../scene/BusPoles'
import type { Passenger, PassengerSpec } from './Passenger'
import { PassengerAI } from './PassengerAI'
import { allocatePlace, type Place } from './Seating'
import { initialPopulation, makePassenger } from './Population'
import { fallAngle, FALL_DURATION } from './PassengerFall'

type Motion = 'stationary' | 'walking' | 'sitting' | 'standing-up'
interface Rider {
  passenger: Passenger
  ai: PassengerAI
  place: Place
  motion: Motion
  path: THREE.Vector3[]
  pose: number
  leaving: boolean
  stepDistance: number
  fallTime?: number
}
const point = (x: number, z: number) => new THREE.Vector3(x, 0, z)
function turn(current: number, target: number, dt: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * Math.min(1, dt * 7)
}

export class PassengerManager {
  private riders: Rider[] = []
  private nextArrival = 8
  private nextExit = 40
  private braking = false
  private nextDrunk = 70 + Math.random() * 65
  private argumentPair = new Set<Passenger>()
  constructor(private bus: BusScene, private onStep?: (x: number, z: number) => void) { this.reset() }
  reset() {
    for (const p of this.bus.passengers) this.bus.scene.remove(p.root)
    this.bus.passengers.length = 0
    this.riders = initialPopulation().map(({ spec, place }) => this.create(spec, place, true))
    const seated = this.riders.filter(r => r.place.pose === 'seated')
    const napCount = Math.min(seated.length, 1 + Math.floor(Math.random() * 3))
    for (let i = 0; i < napCount; i++) {
      const [rider] = seated.splice(Math.floor(Math.random() * seated.length), 1)
      rider.ai.sleepFor(15 + Math.random() * 25)
    }
    this.nextArrival = 8
    this.nextExit = 40
    this.braking = false
    this.nextDrunk = 70 + Math.random() * 65
    this.argumentPair.clear()
  }
  private create(spec: PassengerSpec, place: Place, alreadyAboard: boolean): Rider {
    const passenger = this.bus.addPassenger(spec)
    const rider: Rider = {
      passenger, ai: new PassengerAI(passenger), place, motion: alreadyAboard ? 'stationary' : 'walking',
      path: [], pose: alreadyAboard && place.pose === 'seated' ? 1 : 0, leaving: false, stepDistance: 0,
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
      if (rider.leaving || rider.ai.stunned || rider.motion !== 'stationary' || rider.place.pose !== 'standing') continue
      const place = this.reserve()
      if (!place || place.pose !== 'seated') return
      rider.place = place
      Object.assign(rider.passenger.spec, { x: place.x, z: place.z, yaw: place.yaw, pose: place.pose })
      rider.path = [point(0, rider.passenger.root.position.z), point(0, place.z), point(place.x, place.z)]
      rider.motion = 'walking'
    }
  }
  findFlickTarget() {
    const camera = this.bus.camera
    camera.updateMatrixWorld()
    let best: Passenger | undefined
    let bestScore = Infinity
    for (const rider of this.riders) {
      if (rider.motion !== 'stationary' || rider.leaving || rider.fallTime !== undefined || rider.ai.stunned) continue
      const head = rider.passenger.head.getWorldPosition(new THREE.Vector3())
      if (poleBlocksSight(head, EYE)) continue
      const projected = head.clone().project(camera)
      if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 0.94 || Math.abs(projected.y) > 0.94) continue
      const score = projected.x ** 2 + projected.y ** 2 + head.distanceTo(EYE) * 0.002
      if (score < bestScore) { best = rider.passenger; bestScore = score }
    }
    return best
  }
  canHit(target: Passenger) {
    return this.riders.some(r => r.passenger === target && r.motion === 'stationary' &&
      !r.leaving && r.fallTime === undefined && !r.ai.stunned)
  }
  stun(target: Passenger) {
    const rider = this.riders.find(r => r.passenger === target)
    if (rider) { rider.ai.stunFor(10); rider.passenger.setStunned(true) }
  }
  evidenceWatcher(target: THREE.Vector3) {
    return this.riders.find(r => r.motion === 'stationary' && r.fallTime === undefined &&
      !r.leaving && r.ai.canSeeTarget(target))?.passenger
  }
  get hasDrunk() { return this.riders.some(r => r.passenger.spec.special === 'drunk' && r.motion === 'stationary' && !r.leaving) }
  get doors() {
    const near = (z: number) => this.riders.some(r => r.motion === 'walking' &&
      r.passenger.root.position.x > 1.15 && Math.abs(r.passenger.root.position.z - z) < 0.65)
    return { front: near(-6.12), rear: near(2.96) }
  }
  update(dt: number, time: number, capacity: number, pickingSeconds: number, eventId?: string) {
    if (time >= this.nextArrival && this.riders.length < capacity) {
      const place = this.reserve()
      if (place) {
        const used = new Set(this.riders.flatMap(r => r.passenger.spec.appearanceId === undefined ? [] : [r.passenger.spec.appearanceId]))
        const spec = makePassenger(place, used)
        this.riders.push(this.create(spec, place, false))
      }
      this.nextArrival = time + Math.max(5, 12 - Math.floor(time / 60))
    }
    if (time >= this.nextDrunk && this.riders.length < capacity && !this.hasDrunk) {
      const place = this.reserve()
      if (place) {
        const spec = makePassenger(place, new Set(this.riders.flatMap(r =>
          r.passenger.spec.appearanceId === undefined ? [] : [r.passenger.spec.appearanceId])))
        spec.special = 'drunk'
        spec.persona = 'observer'
        this.riders.push(this.create(spec, place, false))
      }
      this.nextDrunk = time + 90 + Math.random() * 100
    }
    if (eventId !== 'argument') this.argumentPair.clear()
    else if (!this.argumentPair.size) {
      const drunk = this.riders.find(r => r.passenger.spec.special === 'drunk' && r.motion === 'stationary')
      if (drunk) {
        this.argumentPair.add(drunk.passenger)
        const other = this.riders.filter(r => r !== drunk && r.motion === 'stationary')
          .sort((a, b) => a.passenger.root.position.distanceToSquared(drunk.passenger.root.position) -
            b.passenger.root.position.distanceToSquared(drunk.passenger.root.position))[0]
        if (other) this.argumentPair.add(other.passenger)
      }
    }
    if (time >= this.nextExit && this.riders.length > 3) {
      const rider = this.riders.find(r => r.motion === 'stationary' && !r.leaving && !r.ai.stunned)
      if (rider) {
        rider.leaving = true
        rider.ai.wake()
        rider.motion = 'standing-up'
      }
      this.nextExit = time + Math.max(15, 45 - Math.floor(time / 60) * 5)
    }
    const brakeStarted = eventId === 'brake' && !this.braking
    this.braking = eventId === 'brake'
    let watcher: Passenger | null = null
    for (const r of [...this.riders]) {
      const p = r.passenger
      if (r.fallTime !== undefined) {
        r.fallTime += dt
        p.setPose(0)
        p.root.rotation.x = fallAngle(r.fallTime)
        p.body.rotation.z = 0
        if (r.fallTime >= FALL_DURATION) {
          r.fallTime = undefined
          p.root.rotation.x = 0
        }
        continue
      }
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
          r.stepDistance += step
          if (r.stepDistance >= 0.48) {
            r.stepDistance %= 0.48
            this.onStep?.(p.root.position.x, p.root.position.z)
          }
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
          if (r.place.pose === 'seated' && Math.random() < 0.22) r.ai.sleepFor(15 + Math.random() * 25)
        }
      } else {
        p.setPose(r.pose)
        p.root.rotation.y = r.place.yaw
        const seesPlayer = r.ai.update(dt, pickingSeconds, eventId === 'selfie' || eventId === 'brake' || this.argumentPair.has(p), time, eventId)
        if (seesPlayer && !this.argumentPair.has(p)) watcher = p
        p.body.rotation.z = p.spec.special === 'drunk' ? 0.10 * Math.sin(time * 3)
          : eventId === 'brake' ? 0.13 : 0
        if (this.argumentPair.has(p)) {
          p.gesture(time + p.spec.style, 1)
          p.head.rotation.y = 0.65 * Math.sin(time * 4 + p.spec.style)
        }
        if (r.place.pose === 'standing') {
          p.gripHandle()
          if (brakeStarted && !p.gripping && Math.random() < 0.12) r.fallTime = 0
        }
      }
      if (moving && r.ai.canSeePlayer()) watcher = p
    }
    this.assignWaitingRiders()
    return watcher
  }
}
