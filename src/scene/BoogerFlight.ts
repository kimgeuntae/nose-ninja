import * as THREE from 'three'
import type { Passenger } from '../passengers/Passenger'
import { flickPoint } from '../player/FlickPhysics'
import { EYE } from './BusScene'
import { poleBlocksSight } from './BusPoles'
import { makeBooger } from './BoogerModel'

export class BoogerFlight {
  readonly origin = EYE.clone().add(new THREE.Vector3(0.20, -0.18, -0.43))
  private blob = makeBooger()
  private trajectory: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  private active = false
  private elapsed = 0
  private direction = new THREE.Vector3()
  private power = 0
  private readonly samples = 48

  constructor(scene: THREE.Scene) {
    this.blob.visible = false
    scene.add(this.blob)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.samples * 3), 3))
    this.trajectory = new THREE.Line(geometry,
      new THREE.LineBasicMaterial({ color: '#d1e886', transparent: true, opacity: 0.8, depthWrite: false }))
    this.trajectory.visible = false
    this.trajectory.frustumCulled = false
    scene.add(this.trajectory)
  }

  private blocked(from: THREE.Vector3, to: THREE.Vector3) {
    return to.y < 0.08 || to.y > 2.8 || Math.abs(to.x) > 2.22 || to.z < -6.9 || to.z > 5.9 ||
      poleBlocksSight(from, to, 0.10)
  }

  preview(direction?: THREE.Vector3, power = 0.55) {
    this.trajectory.visible = Boolean(direction)
    if (!direction) return
    const positions = this.trajectory.geometry.getAttribute('position')
    const previous = this.origin.clone()
    let count = 0
    for (let i = 0; i < this.samples; i++) {
      const p = flickPoint(this.origin, direction, power, i * 1.8 / (this.samples - 1))
      const point = new THREE.Vector3(p.x, p.y, p.z)
      if (i > 0 && this.blocked(previous, point)) break
      positions.setXYZ(count++, point.x, point.y, point.z)
      previous.copy(point)
    }
    positions.needsUpdate = true
    this.trajectory.geometry.setDrawRange(0, count)
  }

  launch(direction: THREE.Vector3, power: number, level: number) {
    if (this.active) return false
    this.active = true
    this.elapsed = 0
    this.direction.copy(direction).normalize()
    this.power = power
    this.blob.position.copy(this.origin)
    this.blob.scale.setScalar(0.045 + level * 0.10)
    this.blob.visible = true
    this.trajectory.visible = false
    return true
  }

  update(dt: number, hit: (from: THREE.Vector3, to: THREE.Vector3) => Passenger | undefined, stun: (p: Passenger) => void) {
    if (!this.active) return
    this.elapsed += dt
    const previous = this.blob.position.clone()
    const p = flickPoint(this.origin, this.direction, this.power, this.elapsed)
    this.blob.position.set(p.x, p.y, p.z)
    this.blob.rotation.set(this.elapsed * 12, this.elapsed * 9, this.elapsed * 16)
    if (this.blocked(previous, this.blob.position)) { this.clear(); return }
    const passenger = hit(previous, this.blob.position)
    if (passenger) { stun(passenger); this.clear(); return }
    if (this.elapsed >= 2.4) this.clear()
  }

  clear() {
    this.active = false
    this.blob.visible = false
    this.trajectory.visible = false
  }
}
