import * as THREE from 'three'
import { box, mesh, oval, ring, rod, roundedPlane } from './geometry'
import { Passenger, type PassengerSpec } from '../passengers/Passenger'
import { seatPlaces } from '../passengers/Seating'
import { DetectionMarker } from './DetectionMarker'
import { reflectedGazeHits } from '../passengers/GazeGeometry'
import { FaceReaction } from '../passengers/FaceReaction'
import { mirrorPose } from '../systems/EventSystem'
import { busHandles, busPoles } from './BusPoles'

export const EYE = new THREE.Vector3(0, 1.63, 4.8)
const rail = '#d8a64b', frame = '#3d554d', trim = '#768b79'

function cityTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 384
  const c = canvas.getContext('2d')!
  const sky = c.createLinearGradient(0, 0, 0, 384)
  sky.addColorStop(0, '#91c8c2')
  sky.addColorStop(0.65, '#e8d8ac')
  sky.addColorStop(1, '#9ea99a')
  c.fillStyle = sky
  c.fillRect(0, 0, 1024, 384)
  let seed = 37
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  for (let layer = 0; layer < 2; layer++) {
    let x = -20
    while (x < 1024) {
      const w = 38 + random() * 62, h = 45 + random() * (layer ? 110 : 160)
      const y = 294 - h + layer * 24
      c.fillStyle = (layer ? ['#8a9e8b', '#b7a387', '#799790', '#c1ad8d'] : ['#a9b8a6', '#a3b6ad', '#bfc5af'])[Math.floor(random() * (layer ? 4 : 3))]
      c.fillRect(x, y, w - 3, h + 35)
      c.fillStyle = 'rgba(239,224,184,.52)'
      for (let xx = x + 7; xx < x + w - 8; xx += 13)
        for (let yy = y + 11; yy < y + h - 4; yy += 17) c.fillRect(xx, yy, 5, 8)
      x += w
    }
  }
  c.fillStyle = '#89968a'
  c.fillRect(0, 319, 1024, 65)
  c.fillStyle = '#d2c6a3'
  c.fillRect(0, 327, 1024, 5)
  for (let x = 0; x < 1024; x += 72) c.fillRect(x, 361, 34, 3)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  return t
}

function seat(parent: THREE.Object3D, x: number, z: number, yaw: number) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  parent.add(g)
  rod(g, '#65736a', [0, 0.08, 0], [0, 0.56, 0], 0.055)
  box(g, '#334a43', 0, 0.55, 0, 0.66, 0.13, 0.62)
  box(g, '#527c67', 0, 0.63, 0.015, 0.62, 0.14, 0.57, 0.09)
  const back = box(g, '#365849', 0, 0.98, -0.27, 0.68, 0.71, 0.15, 0.09)
  back.rotation.x = -0.10
  const pad = box(g, '#648c72', 0, 1.0, -0.17, 0.57, 0.57, 0.12, 0.08)
  pad.rotation.x = -0.10
  rod(g, rail, [-0.25, 1.31, -0.29], [0.25, 1.31, -0.29], 0.025)
}

export class BusScene {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(66, 1, 0.08, 65)
  readonly passengers: Passenger[] = []
  private city: THREE.CanvasTexture
  private driver: Passenger
  private driverStun = 0
  private driverReaction = new FaceReaction()
  private hijackState = false
  private originalDriver: Passenger
  private replacementDriver: Passenger
  private doorLeaves: { group: THREE.Group; z: number; side: number; door: 'front' | 'rear' }[] = []
  private doorAmount = { front: 0, rear: 0 }
  readonly mirrorCamera = new THREE.PerspectiveCamera(24, 3.2, 0.08, 30)
  private mirrorSurface: THREE.Mesh
  private mirrorNormal = new THREE.Vector3()
  private mirrorMount = new THREE.Group()
  private readonly mirrorPosition = new THREE.Vector3(0, 2.53, -6.55)
  private detection: DetectionMarker
  constructor() {
    const s = this.scene
    s.background = new THREE.Color('#b8c6ad')
    this.camera.position.copy(EYE)
    this.camera.lookAt(0, 1.46, -5)
    s.add(new THREE.HemisphereLight('#fff0d0', '#9caf9e', 2.15))
    const sun = new THREE.DirectionalLight('#ffe2aa', 2.35)
    sun.position.set(-5, 6, 1)
    s.add(sun)
    const fill = new THREE.DirectionalLight('#b2dedc', 0.7)
    fill.position.set(3, 2, -5)
    s.add(fill)
    this.city = cityTexture()
    const glassView = new THREE.MeshBasicMaterial({ map: this.city, side: THREE.DoubleSide })
    box(s, '#424e43', 0, -0.10, -0.6, 4.65, 0.20, 13.1)
    box(s, '#596358', 0, 0.005, -0.7, 1.34, 0.025, 12.8)
    for (const side of [-1, 1]) {
      box(s, rail, side * 0.69, 0.025, -0.6, 0.035, 0.025, 12.8)
      const openings: [number, number][] = [[-6.67, -5.57], [2.41, 3.51]]
      const segments = (start: number, end: number): [number, number][] => {
        let parts: [number, number][] = [[start, end]]
        if (side < 0) return parts
        for (const [lo, hi] of openings) parts = parts.flatMap(([a, b]) =>
          b <= lo || a >= hi ? [[a, b] as [number, number]] :
            [[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([x, y]) => y - x > 0.02) as [number, number][])
        return parts
      }
      for (const [a, b] of segments(-7.1, 5.9)) {
        box(s, '#788875', side * 2.24, 0.51, (a + b) / 2, 0.16, 1.03, b - a)
        box(s, frame, side * 2.23, 1.04, (a + b) / 2, 0.20, 0.12, b - a)
      }
      box(s, frame, side * 2.23, 2.73, -0.6, 0.20, 0.19, 13)
      for (let z = -6.9; z < 5.8; z += 2.12) {
        for (const [a, b] of segments(z + 0.07, z + 2.05)) {
          const panel = mesh(s, new THREE.PlaneGeometry(b - a, 1.57), glassView, side * 2.24, 1.89, (a + b) / 2)
          panel.rotation.y = Math.PI / 2
          box(s, '#9caa91', side * 2.18, 2.33, (a + b) / 2, 0.055, 0.035, b - a)
          box(s, '#9eaa91', side * 2.12, 0.78, (a + b) / 2, 0.04, 0.045, b - a)
        }
        if (side < 0 || !openings.some(([a, b]) => z > a && z < b))
          box(s, frame, side * 2.22, 1.89, z, 0.19, 1.72, 0.12)
      }
      rod(s, rail, [side * 0.91, 2.52, -6.7], [side * 0.91, 2.52, 5.7], 0.042)
      for (const { x, z } of busPoles.filter(pole => Math.sign(pole.x) === side)) {
        rod(s, rail, [x, 0.06, z], [x, 2.75, z], 0.033)
        oval(s, '#a48342', x, 0.07, z, 0.09, 0.035, 0.09)
      }
      for (const { z } of busHandles.filter(handle => Math.sign(handle.x) === side)) {
        rod(s, '#4d5545', [side * 0.91, 2.51, z], [side * 0.91, 2.31, z], 0.018)
        const handle = ring(s, rail, side * 0.91, 2.23, z, 0.085, 0.018)
        handle.scale.y = 1.25
      }
    }
    box(s, '#aeb49b', 0, 2.91, -0.6, 4.62, 0.18, 13.1)
    for (const side of [-1, 1]) {
      box(s, '#728573', side * 1.62, 2.78, -0.6, 0.55, 0.12, 13)
      const lightMat = new THREE.MeshStandardMaterial({ color: '#fff0c2', emissive: '#ffd793', emissiveIntensity: 0.55 })
      for (let z = -6; z < 5; z += 2.1)
        mesh(s, new THREE.BoxGeometry(0.20, 0.028, 1.65), lightMat, side * 1.35, 2.78, z)
    }
    // Front bulkhead and windshield.
    box(s, frame, 0, 0.65, -7.05, 4.5, 1.3, 0.18)
    const windshield = mesh(s, new THREE.PlaneGeometry(4.20, 1.48), glassView, 0, 1.98, -6.94)
    windshield.rotation.y = 0
    box(s, frame, 0, 2.73, -7.0, 4.5, 0.18, 0.22)
    box(s, frame, 0, 1.98, -6.90, 0.075, 1.48, 0.09)
    box(s, '#35473f', -1.35, 1.04, -6.35, 1.52, 0.31, 0.75, 0.12)
    const wheel = ring(s, '#28362f', -1.35, 1.25, -5.99, 0.24, 0.028)
    wheel.rotation.x = -0.65
    wheel.layers.set(1)
    this.camera.layers.enable(1)
    seat(s, -1.38, -5.65, Math.PI)
    const driver = new Passenger({ x: -1.38, z: -5.65, yaw: Math.PI, persona: 'observer', pose: 'seated', skin: '#ab7757', coat: '#34495b', hair: '#3e3029', style: 0 })
    this.driver = driver
    this.originalDriver = driver
    this.replacementDriver = new Passenger({ x: -1.38, z: -5.65, yaw: Math.PI, persona: 'observer', pose: 'seated', skin: '#c58d69', coat: '#403e49', hair: '#302820', style: 1 })
    this.replacementDriver.root.visible = false
    s.add(driver.root, this.replacementDriver.root)
    // The central mirror display uses a dedicated view of the driver's face.
    this.mirrorCamera.position.set(-1.38, 1.58, -6.75)
    this.mirrorCamera.lookAt(-1.38, 1.46, -5.65)
    // Aim the mirror normal between the driver's eyes and the player's seat.
    const driverEye = driver.head.getWorldPosition(new THREE.Vector3())
    this.mirrorNormal.copy(driverEye).sub(this.mirrorPosition).normalize()
      .add(EYE.clone().sub(this.mirrorPosition).normalize()).normalize()
    s.add(this.mirrorMount)
    // Enlarge the display near the ceiling for a readable view of the driver.
    // The driver's gaze still uses the forward mirror position above.
    const displayPosition = new THREE.Vector3(0, 2.48, 1.1)
    box(this.mirrorMount, '#34453a', 0, 2.80, 1.1, 0.30, 0.07, 0.22)
    rod(this.mirrorMount, '#34453a', [0, 2.79, 1.1], [0, 2.63, 1.1], 0.035)
    const mirrorFace = new THREE.Group()
    mirrorFace.position.copy(displayPosition)
    mirrorFace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), EYE.clone().sub(displayPosition).normalize())
    mirrorFace.scale.set(1.0, 0.775, 0.75)
    this.mirrorMount.add(mirrorFace)
    box(mirrorFace, '#29382f', 0, 0, 0, 1.10, 0.42, 0.075, 0.065)
    this.mirrorSurface = mesh(mirrorFace, roundedPlane(0.98, 0.32, 0.045),
      new THREE.MeshBasicMaterial({ color: '#a9c0ae' }), 0, 0, 0.052)
    this.detection = new DetectionMarker(s)
    const sign = document.createElement('canvas')
    sign.width = 512
    sign.height = 80
    const ctx = sign.getContext('2d')!
    ctx.fillStyle = '#26372c'
    ctx.fillRect(0, 0, 512, 80)
    ctx.fillStyle = '#e5b867'
    ctx.font = 'bold 43px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('09  CITY LOOP', 256, 42)
    const signTexture = new THREE.CanvasTexture(sign)
    signTexture.colorSpace = THREE.SRGBColorSpace
    mesh(s, new THREE.PlaneGeometry(0.92, 0.17), new THREE.MeshBasicMaterial({ map: signTexture }), 1.45, 2.56, -6.88)
    // Sliding door leaves open as passengers cross the front and rear thresholds.
    for (const [door, z] of [['front', -6.12], ['rear', 2.96]] as const) {
      for (const side of [-1, 1]) {
        const group = new THREE.Group()
        const center = z + side * 0.275
        group.position.set(2.22, 0, center)
        s.add(group)
        box(group, frame, 0, 0.52, 0, 0.09, 1.04, 0.54)
        for (const edge of [-0.25, 0.25]) box(group, frame, 0, 1.88, edge, 0.09, 1.72, 0.04)
        const pane = mesh(group, new THREE.PlaneGeometry(0.48, 1.56), glassView, 0, 1.89, 0)
        pane.rotation.y = Math.PI / 2
        box(group, rail, -0.07, 1.20, -side * 0.15, 0.055, 0.35, 0.035)
        this.doorLeaves.push({ group, z: center, side, door })
      }
    }
    for (const place of seatPlaces) seat(s, Math.sign(place.x) * 1.72, place.z, place.yaw)
  }
  addPassenger(spec: PassengerSpec) {
    const p = new Passenger(spec)
    this.passengers.push(p)
    this.scene.add(p.root)
    return p
  }
  setMirrorTexture(texture: THREE.Texture) {
    const surface = this.mirrorSurface.material as THREE.MeshBasicMaterial
    surface.color.set('#ffffff')
    surface.map = texture
    surface.needsUpdate = true
  }
  setMirrorVisible(visible: boolean) { this.mirrorMount.visible = visible }
  markDetection(watcher: Passenger | null) {
    const head = (watcher ?? this.driver).head
    this.detection.show(head, this.camera.position)
    const projected = head.getWorldPosition(new THREE.Vector3()).project(this.camera)
    return projected.x < 0
  }
  clearDetection() { this.detection.clear() }
  updateDetection(dt: number) { this.detection.update(dt) }
  updateDoors(dt: number, doors: { front: boolean; rear: boolean }) {
    for (const door of ['front', 'rear'] as const) {
      const target = doors[door] ? 1 : 0
      this.doorAmount[door] += (target - this.doorAmount[door]) * Math.min(1, dt * 5)
    }
    for (const leaf of this.doorLeaves)
      leaf.group.position.z = leaf.z + leaf.side * 0.54 * this.doorAmount[leaf.door]
  }
  passengerForObject(object: THREE.Object3D): Passenger | undefined {
    for (let node: THREE.Object3D | null = object; node; node = node.parent) {
      if (node === this.originalDriver.root) return this.originalDriver
      if (node === this.replacementDriver.root) return this.replacementDriver
      const passenger = this.passengers.find(p => p.root === node)
      if (passenger) return passenger
    }
    return undefined
  }
  get currentDriver() { return this.driver }
  get driverStunned() { return this.driverStun > 0 }
  reactDriver() { if (!this.driverStunned) this.driverReaction.start() }
  stunDriver() {
    this.driverReaction.clear()
    this.driverStun = 10
    this.driver.setStunned(true)
  }
  resetDriverStun() {
    this.driverStun = 0
    this.driverReaction.clear()
    this.originalDriver.setStunned(false)
    this.replacementDriver.setStunned(false)
  }
  setHijacked(hijacked: boolean) {
    if (hijacked !== this.hijackState) {
      this.resetDriverStun()
      this.hijackState = hijacked
    }
    this.originalDriver.root.visible = !hijacked
    this.replacementDriver.root.visible = hijacked
    this.driver = hijacked ? this.replacementDriver : this.originalDriver
  }
  updateDriver(dt: number, checkingMirror: boolean, elapsed = 0) {
    const f = 1 - Math.exp(-dt * 6)
    const head = this.driver.head
    if (this.driverStun > 0) {
      this.driverStun = Math.max(0, this.driverStun - dt)
      this.driver.setStunned(true, elapsed + this.driverStun)
      this.driver.flinch(0)
      head.rotation.x = 1.05
      head.rotation.y = Math.sin(this.driverStun * 2) * 0.06
      this.driver.aimEyes(0, 0)
      return false
    }
    this.driver.setStunned(false)
    const reacting = this.driverReaction.active
    const flinch = this.driverReaction.flinch
    const pose = reacting ? { lift: 1 - flinch, ready: flinch === 0 } : mirrorPose(checkingMirror ? elapsed : 0)
    const dip = !reacting && checkingMirror && elapsed < 0.25 ? Math.sin(Math.PI * elapsed / 0.25) * 0.12 : 0
    const pitch = 0.34 - 0.82 * pose.lift + dip - 0.18 * flinch
    const yaw = -0.48 * pose.lift
    this.driver.flinch(flinch)
    const turn = reacting ? 1 - Math.exp(-dt * 18) : checkingMirror ? 1 : f
    head.rotation.x += (pitch - head.rotation.x) * turn
    head.rotation.y += (yaw - head.rotation.y) * turn
    if (pose.lift > 0) this.driver.aimEyesAt(this.mirrorPosition, 0.70, 0.48, turn * pose.lift)
    else this.driver.aimEyes(0, 0.14, 0.70, 0.48, turn)
    if (reacting) this.driverReaction.update(dt)
    const towardMirror = this.mirrorPosition.clone().sub(head.getWorldPosition(new THREE.Vector3()))
    return (reacting || checkingMirror) && pose.ready && reflectedGazeHits(this.driver.gazeDirection(), towardMirror,
      this.mirrorNormal, EYE.clone().sub(this.mirrorPosition))
  }
  updateEnvironment(dt: number) {
    this.city.offset.x = (this.city.offset.x + dt * 0.012) % 1
  }
  resize(width: number, height: number) {
    this.camera.aspect = width / height
    // Keep the aisle and side passengers visible on narrower screens.
    this.camera.fov = this.camera.aspect < 1.25 ? 76 : 66
    this.camera.updateProjectionMatrix()
  }
}
