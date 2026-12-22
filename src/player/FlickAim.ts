import * as THREE from 'three'
import { CHARGE_SECONDS } from './FlickPhysics'

export type AimDevice = 'mouse' | 'keyboard'

export class FlickAim {
  active = false
  private device: AimDevice = 'keyboard'
  private pointer = new THREE.Vector2()
  private arrows = new Set<string>()
  private charging?: AimDevice
  private chargeTime = 0
  private yaw = 0
  private pitch = -0.025

  get power() { return Math.min(1, this.chargeTime / CHARGE_SECONDS) }
  get isCharging() { return this.charging !== undefined }

  begin(device: AimDevice) {
    this.active = true
    this.device = device
    this.charging = undefined
    this.chargeTime = 0
    this.yaw = 0
    this.pitch = -0.025
    this.arrows.clear()
  }

  cancel() {
    this.active = false
    this.charging = undefined
    this.chargeTime = 0
    this.arrows.clear()
  }

  update(dt: number) {
    if (!this.active) return
    if (this.charging) this.chargeTime = Math.min(CHARGE_SECONDS, this.chargeTime + dt)
    if (this.device === 'keyboard') {
      const horizontal = Number(this.arrows.has('ArrowRight')) - Number(this.arrows.has('ArrowLeft'))
      const vertical = Number(this.arrows.has('ArrowUp')) - Number(this.arrows.has('ArrowDown'))
      this.yaw = THREE.MathUtils.clamp(this.yaw + horizontal * dt * 0.85, -1.05, 1.05)
      this.pitch = THREE.MathUtils.clamp(this.pitch + vertical * dt * 0.55, -0.65, 0.55)
    }
  }

  direction(camera: THREE.PerspectiveCamera, origin: THREE.Vector3) {
    camera.updateMatrixWorld()
    if (this.device === 'mouse') {
      const point = new THREE.Vector3(this.pointer.x, this.pointer.y, 0.5).unproject(camera)
      const ray = point.sub(camera.position).normalize()
      return camera.position.clone().addScaledVector(ray, 10).sub(origin).normalize()
    }
    const cp = Math.cos(this.pitch)
    return new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp)
      .applyQuaternion(camera.quaternion).normalize()
  }

  screenPosition(camera: THREE.PerspectiveCamera, origin: THREE.Vector3) {
    if (this.device === 'mouse') return this.pointer.clone()
    const projected = origin.clone().addScaledVector(this.direction(camera, origin), 10).project(camera)
    return new THREE.Vector2(projected.x, projected.y)
  }

  attach(isPlaying: () => boolean, fire: (power: number) => void) {
    const pointerAt = (e: MouseEvent) => {
      this.pointer.set(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2)
    }
    const release = (device: AimDevice) => {
      if (!this.active || this.charging !== device) return
      const power = Math.max(0.08, this.power)
      fire(power)
    }
    window.addEventListener('mousemove', e => {
      pointerAt(e)
      if (this.active && !this.charging) this.device = 'mouse'
    })
    window.addEventListener('mousedown', e => {
      pointerAt(e)
      if (!this.active || !isPlaying()) return
      if (e.button === 2) { this.cancel(); return }
      if (e.button !== 0 || this.charging || (e.target as HTMLElement).closest('button')) return
      pointerAt(e)
      this.device = 'mouse'
      this.charging = 'mouse'
      this.chargeTime = 0
    })
    window.addEventListener('mouseup', e => { if (e.button === 0) release('mouse') })
    window.addEventListener('keydown', e => {
      if (!this.active || !isPlaying()) return
      if (e.code === 'Escape') { this.cancel(); return }
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat && !this.charging) {
          this.device = 'keyboard'
          this.charging = 'keyboard'
          this.chargeTime = 0
        }
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
        e.preventDefault()
        if (!this.charging || this.charging === 'keyboard') {
          this.device = 'keyboard'
          this.arrows.add(e.code)
        }
      }
    })
    window.addEventListener('keyup', e => {
      this.arrows.delete(e.code)
      if (e.code === 'Space') release('keyboard')
    })
    window.addEventListener('blur', () => this.cancel())
  }
}
