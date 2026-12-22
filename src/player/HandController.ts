import * as THREE from 'three'
import { material, oval, rod } from '../scene/geometry'
import { foregroundLayout } from './ForegroundLayout'
import { PickingMotion } from './PickingMotion'
import { makeBooger } from '../scene/BoogerModel'

export class HandController {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(66, 1, 0.01, 5)
  private rig = new THREE.Group()
  private hand = new THREE.Group()
  private motion = new PickingMotion()
  private blob = makeBooger()
  private action?: 'eat' | 'flick'
  private actionTime = 0
  private actionLevel = 0
  get busy() { return this.action !== undefined }

  playAction(action: 'eat' | 'flick', level: number) {
    this.action = action
    this.actionTime = 0
    this.actionLevel = level
  }
  get contact() { return this.motion.contact }
  private phase = 0
  constructor() {
    this.scene.add(new THREE.HemisphereLight('#ffe6c4', '#bb9078', 2.4))
    const light = new THREE.DirectionalLight('#ffe3ba', 2.1)
    light.position.set(-2, 3, 2)
    this.scene.add(light)
    // Camera-space geometry stays fixed to the player's eye line.
    const skin = '#d59370'
    // A tapered bridge extends beyond the near edge of the view. Only its
    // upper surface and the tip are visible from the player's eye position.
    const profile = [
      [0.025, -0.50, -0.32, 0.052, 0.085],
      [0.005, -0.45, -0.48, 0.049, 0.075],
      [-0.025, -0.40, -0.62, 0.055, 0.060],
      [-0.035, -0.39, -0.72, 0.085, 0.052],
      [-0.038, -0.405, -0.78, 0.044, 0.033],
      [-0.038, -0.415, -0.80, 0.002, 0.003],
    ]
    const curve = new THREE.CatmullRomCurve3(profile.map(p => new THREE.Vector3(p[0], p[1], p[2])))
    const vertices: number[] = [], indices: number[] = []
    const rings = 40, slices = 24
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, center = curve.getPoint(t)
      const f = t * (profile.length - 1), j = Math.min(profile.length - 2, Math.floor(f)), blend = f - j
      const w = THREE.MathUtils.lerp(profile[j][3], profile[j + 1][3], blend)
      const h = THREE.MathUtils.lerp(profile[j][4], profile[j + 1][4], blend)
      for (let k = 0; k < slices; k++) {
        const angle = k / slices * Math.PI * 2
        vertices.push(center.x + Math.cos(angle) * w, center.y + Math.sin(angle) * h, center.z)
        if (i < rings) {
          const a = i * slices + k, b = i * slices + (k + 1) % slices
          indices.push(a, a + slices, b, b, a + slices, b + slices)
        }
      }
    }
    const noseGeometry = new THREE.BufferGeometry()
    noseGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    noseGeometry.setIndex(indices)
    noseGeometry.computeVertexNormals()
    this.scene.add(this.rig)
    this.rig.add(new THREE.Mesh(noseGeometry, material(skin, 0.82)))
    this.rig.add(this.hand)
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
    this.hand.add(this.blob)
    this.blob.position.set(-0.005, 0.135, -0.035)
    this.blob.visible = false
    this.hand.position.set(0.39, -0.48, -0.66)
  }
  resize(aspect: number, height: number, footerHeight: number) {
    // Keep the foreground at a consistent screen position on every viewport.
    this.camera.aspect = aspect
    this.camera.fov = 66
    this.camera.updateProjectionMatrix()
    const layout = foregroundLayout(aspect, height, footerHeight)
    this.rig.scale.set(layout.scale, layout.scale, 1)
    this.rig.position.y = layout.offsetY
  }
  update(dt: number, picking: boolean, urgent: boolean, level = 0) {
    const a = this.motion.update(dt, picking, urgent)
    this.phase += dt * 9
    // The fingertip reaches the right nostril, then makes short circular strokes.
    const strokeX = Math.sin(this.phase) * 0.006 * a
    const strokeY = Math.cos(this.phase) * 0.005 * a
    this.hand.position.set(0.39 * (1 - a) + 0.075 * a + strokeX,
      -0.48 * (1 - a) - 0.52 * a - 0.14 * Math.sin(Math.PI * a) + strokeY, -0.66)
    this.hand.rotation.z = 0.28 * (1 - a) + (0.25 + 0.07 * Math.sin(this.phase)) * a
    let visibleLevel = level
    if (this.action) {
      this.actionTime += dt
      const t = Math.min(1, this.actionTime / 0.55)
      const arc = Math.sin(Math.PI * t)
      if (this.action === 'eat') {
        this.hand.position.x -= 0.23 * arc
        this.hand.position.y -= 0.32 * arc
        visibleLevel = this.actionLevel * Math.max(0, 1 - t * 2.5)
      } else {
        this.hand.position.x += 0.12 * arc
        this.hand.rotation.z -= 0.65 * arc
        visibleLevel = 0
      }
      if (t >= 1) this.action = undefined
    }
    this.blob.visible = visibleLevel > 0.015
    this.blob.scale.setScalar(0.009 + 0.065 * visibleLevel)
  }
}
