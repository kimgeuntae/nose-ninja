import * as THREE from 'three'
import type { Passenger } from '../passengers/Passenger'
import { EYE } from './BusScene'
import { makeBooger } from './BoogerModel'

export class BoogerFlight {
  private blob = makeBooger()
  private reticle: THREE.Mesh
  private target?: Passenger
  private elapsed = 0
  private discardTime?: number
  private discardScale = 0
  private start = new THREE.Vector3()

  constructor(scene: THREE.Scene) {
    this.blob.visible = false
    scene.add(this.blob)
    this.reticle = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.265, 40),
      new THREE.MeshBasicMaterial({ color: '#c8df77', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }))
    this.reticle.visible = false
    scene.add(this.reticle)
  }

  preview(target: Passenger | undefined, camera: THREE.Camera) {
    this.reticle.visible = Boolean(target) && !this.target
    if (target) {
      target.head.getWorldPosition(this.reticle.position)
      camera.getWorldQuaternion(this.reticle.quaternion)
    }
  }

  launch(target: Passenger) {
    if (this.target || this.discardTime !== undefined) return false
    this.target = target
    this.elapsed = 0
    this.start.copy(EYE).add(new THREE.Vector3(0.20, -0.18, -0.43))
    this.blob.position.copy(this.start)
    this.blob.scale.setScalar(0.12)
    this.blob.visible = true
    this.reticle.visible = false
    return true
  }

  discard(level: number) {
    if (this.target || this.discardTime !== undefined) return false
    this.discardTime = 0
    this.discardScale = 0.015 + level * 0.055
    this.start.copy(EYE).add(new THREE.Vector3(0.20, -0.18, -0.43))
    this.blob.position.copy(this.start)
    this.blob.scale.setScalar(this.discardScale)
    this.blob.visible = true
    return true
  }

  update(dt: number, present: (p: Passenger) => boolean, hit: (p: Passenger) => void) {
    if (this.discardTime !== undefined) {
      const t = this.discardTime += dt
      this.blob.position.copy(this.start).add(new THREE.Vector3(t * 0.8, t * 0.3 - t * t * 2.5, -t * 0.9))
      this.blob.rotation.set(t * 9, t * 7, t * 12)
      if (t >= 0.85) this.clear()
      return
    }
    if (!this.target) return
    if (!present(this.target)) { this.clear(); return }
    this.elapsed += dt
    const t = Math.min(1, this.elapsed / 0.55)
    const end = this.target.head.getWorldPosition(new THREE.Vector3())
    this.blob.position.copy(this.start).lerp(end, t)
    this.blob.position.y += Math.sin(Math.PI * t) * 0.45
    this.blob.rotation.set(t * 8, t * 6, t * 11)
    this.blob.scale.setScalar(0.12 + t * 0.035)
    if (t >= 1) {
      hit(this.target)
      this.clear()
    }
  }

  clear() {
    this.target = undefined
    this.discardTime = undefined
    this.blob.visible = false
    this.reticle.visible = false
  }
}
