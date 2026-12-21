import * as THREE from 'three'
import { oval, rod } from '../scene/geometry'

export class HandController {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(66, 1, 0.01, 5)
  private hand = new THREE.Group()
  private amount = 0
  private phase = 0
  constructor() {
    this.scene.add(new THREE.HemisphereLight('#ffe6c4', '#bb9078', 2.4))
    const light = new THREE.DirectionalLight('#ffe3ba', 2.1)
    light.position.set(-2, 3, 2)
    this.scene.add(light)
    // Camera-space geometry stays fixed to the player's eye line.
    const skin = '#d59370'
    const nose = new THREE.Group()
    nose.position.set(0, -0.35, -0.70)
    nose.scale.setScalar(0.75)
    this.scene.add(nose)
    oval(nose, skin, 0, 0.015, 0, 0.067, 0.105, 0.065)
    oval(nose, skin, 0, -0.038, 0.025, 0.090, 0.052, 0.078)
    for (const side of [-1, 1]) {
      oval(nose, skin, side * 0.075, -0.045, 0.005, 0.045, 0.04, 0.05)
      oval(nose, '#694334', side * 0.053, -0.059, 0.091, 0.024, 0.013, 0.020)
    }
    this.scene.add(this.hand)
    oval(this.hand, skin, 0.095, -0.075, 0.015, 0.080, 0.105, 0.047)
    rod(this.hand, skin, [0.06, -0.02, 0.01], [0.015, 0.065, -0.005], 0.028)
    rod(this.hand, skin, [0.015, 0.065, -0.005], [-0.005, 0.11, -0.035], 0.025)
    oval(this.hand, skin, -0.005, 0.11, -0.035, 0.025, 0.03, 0.026)
    oval(this.hand, '#e6b292', -0.006, 0.118, -0.014, 0.016, 0.021, 0.006)
    for (let i = 0; i < 3; i++) {
      const x = 0.075 + i * 0.037
      oval(this.hand, skin, x, -0.005 - i * 0.012, 0.015, 0.026, 0.054, 0.036)
    }
    oval(this.hand, skin, 0.015, -0.065, 0.035, 0.032, 0.07, 0.034)
    rod(this.hand, skin, [0.11, -0.13, 0.02], [0.14, -0.29, 0.02], 0.055)
    oval(this.hand, '#586d66', 0.15, -0.30, 0.02, 0.072, 0.08, 0.066)
    this.hand.position.z = -0.57
  }
  resize(aspect: number, fov: number) {
    this.camera.aspect = aspect
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
  }
  update(dt: number, picking: boolean, urgent: boolean) {
    const target = picking ? 1 : 0
    const speed = picking ? 3.8 : urgent ? 11 : 4.5
    this.amount += (target - this.amount) * Math.min(1, dt * speed)
    this.phase += dt * 9
    const a = this.amount
    // The fingertip reaches the right nostril, then makes short circular strokes.
    const strokeX = Math.sin(this.phase) * 0.009 * a
    const strokeY = Math.cos(this.phase) * 0.007 * a
    this.hand.position.set(0.29 * (1 - a) + 0.085 * a + strokeX,
      -0.80 * (1 - a) - 0.435 * a + strokeY, -0.52)
    this.hand.rotation.z = 0.28 * (1 - a) + (0.25 + 0.07 * Math.sin(this.phase)) * a
  }
}
