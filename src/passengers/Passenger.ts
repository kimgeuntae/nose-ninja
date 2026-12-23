import * as THREE from 'three'
import { box, mesh, oval, ring, rod } from '../scene/geometry'
import { busHandles } from '../scene/BusPoles'
import { isFacePoint } from './FaceReaction'

export type Persona = 'phone' | 'book' | 'window' | 'observer' | 'sleepy' | 'skeptic'
export type Pose = 'seated' | 'standing'
export interface PassengerSpec {
  x: number
  z: number
  yaw: number
  persona: Persona
  pose: Pose
  skin: string
  coat: string
  hair: string
  style: number
  appearanceId?: number
  special?: 'drunk'
}

let sleepTexture: THREE.CanvasTexture | undefined
function sleepMarkTexture() {
  if (sleepTexture) return sleepTexture
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.font = 'italic 900 76px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 10
  ctx.strokeStyle = '#16456c'
  ctx.fillStyle = '#63c9ff'
  ctx.strokeText('zzz', 128, 64)
  ctx.fillText('zzz', 128, 64)
  sleepTexture = new THREE.CanvasTexture(canvas)
  sleepTexture.colorSpace = THREE.SRGBColorSpace
  return sleepTexture
}

function jointLimb(parent: THREE.Object3D, color: string, radius: number) {
  const limb = mesh(parent, new THREE.CylinderGeometry(radius, radius, 1, 12), color, 0, 0, 0)
  return (a: THREE.Vector3, b: THREE.Vector3) => {
    const delta = b.clone().sub(a)
    const length = delta.length()
    limb.position.copy(a).addScaledVector(delta, 0.5)
    limb.scale.y = length
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize())
  }
}

export class Passenger {
  readonly root = new THREE.Group()
  readonly head = new THREE.Group()
  readonly spec: PassengerSpec
  readonly phone = new THREE.Group()
  readonly book = new THREE.Group()
  readonly body = new THREE.Group()
  private sleepMark = new THREE.Sprite()
  private stars = new THREE.Group()
  private upper = new THREE.Group()
  private shoulderHeight = 0
  private pupils: THREE.Mesh[] = []
  private eyeWhites: THREE.Mesh[] = []
  private closedLids: THREE.Mesh[] = []
  private eyeYaw = 0
  private eyePitch = 0
  private torso: THREE.Mesh
  private hips: THREE.Mesh
  private arms: THREE.Group[] = []
  private grips: { group: THREE.Group; upper: ReturnType<typeof jointLimb>; lower: ReturnType<typeof jointLimb>; hand: THREE.Mesh }[] = []
  gripping = false
  private legs: { thigh: ReturnType<typeof jointLimb>; shin: ReturnType<typeof jointLimb>; foot: THREE.Mesh }[] = []

  constructor(spec: PassengerSpec) {
    this.spec = spec
    const { skin, coat, hair, style } = spec
    this.root.position.set(spec.x, 0, spec.z)
    this.root.rotation.order = 'YXZ'
    this.root.rotation.y = spec.yaw
    this.root.add(this.body)
    this.body.add(this.upper)
    const trousers = ['#303d50', '#383842', '#354944'][style % 3]
    this.torso = oval(this.upper, coat, 0, -0.25, 0, 0.26, 0.4, 0.17)
    this.hips = oval(this.body, trousers, 0, 0.91, 0, 0.23, 0.14, 0.17)
    rod(this.upper, skin, [0, 0.04, 0], [0, 0.16, 0], 0.085)
    if (style % 2 === 0) {
      oval(this.upper, '#e5d7b8', 0, -0.06, 0.145, 0.075, 0.15, 0.025)
      for (let j = 0; j < 3; j++) oval(this.upper, '#bba57d', 0.075, -0.15 - j * 0.085, 0.145, 0.015, 0.015, 0.012)
    }
    for (const side of [-1, 1]) {
      const arm = new THREE.Group()
      this.arms.push(arm)
      this.upper.add(arm)
      const elbow = [side * 0.27, -0.24, 0.08]
      const hand = spec.persona === 'phone' || spec.persona === 'book' ? [side * 0.10, -0.23, 0.31] : [side * 0.20, -0.39, 0.18]
      rod(arm, coat, [side * 0.20, 0, 0], elbow, 0.087)
      rod(arm, coat, elbow, hand, 0.073)
      oval(arm, skin, ...hand as [number, number, number], 0.07, 0.075, 0.065)
      this.legs.push({
        thigh: jointLimb(this.body, trousers, 0.105),
        shin: jointLimb(this.body, trousers, 0.085),
        foot: oval(this.body, '#343039', side * 0.13, 0.105, 0, 0.10, 0.08, 0.19),
      })
    }
    for (const side of [-1, 1]) {
      const group = new THREE.Group()
      this.upper.add(group)
      group.visible = false
      this.grips.push({
        group,
        upper: jointLimb(group, coat, 0.083),
        lower: jointLimb(group, skin, 0.058),
        hand: oval(group, skin, 0, 0, 0, 0.065, 0.078, 0.065),
      })
    }
    this.upper.add(this.head)
    this.head.position.y = 0.31
    this.head.rotation.order = 'YXZ'
    this.sleepMark.material = new THREE.SpriteMaterial({ map: sleepMarkTexture(), transparent: true, depthWrite: false })
    this.sleepMark.scale.set(0.57, 0.285, 1)
    this.sleepMark.visible = false
    this.upper.add(this.sleepMark)
    const starShape = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const angle = Math.PI / 2 + i * Math.PI / 5
      const radius = i % 2 ? 0.035 : 0.075
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
      if (i === 0) starShape.moveTo(x, y)
      else starShape.lineTo(x, y)
    }
    starShape.closePath()
    const starGeometry = new THREE.ShapeGeometry(starShape)
    const starMaterial = new THREE.MeshBasicMaterial({ color: '#ffdb64', side: THREE.DoubleSide })
    for (let i = 0; i < 3; i++) this.stars.add(new THREE.Mesh(starGeometry, starMaterial))
    this.stars.visible = false
    this.upper.add(this.stars)
    oval(this.head, skin, 0, 0, 0, 0.174, 0.222, 0.17)
    for (const side of [-1, 1]) {
      oval(this.head, skin, side * 0.17, -0.025, 0, 0.04, 0.065, 0.044)
      this.eyeWhites.push(oval(this.head, '#f6e5cb', side * 0.069, 0.022, 0.145, 0.050, 0.034, 0.028))
      const lid = oval(this.head, '#795044', side * 0.069, 0.018, 0.164, 0.047, 0.009, 0.012)
      lid.rotation.z = -side * 0.08
      lid.visible = false
      this.closedLids.push(lid)
      this.pupils.push(oval(this.head, '#342b28', side * 0.069, 0.020, 0.167, 0.021, 0.027, 0.014))
      const brow = oval(this.head, hair, side * 0.073, 0.075, 0.15, 0.060, 0.015, 0.018)
      brow.rotation.z = side * (style % 2 ? 0.13 : -0.08)
    }
    oval(this.head, skin, 0, -0.025, 0.175, 0.045, 0.063, 0.056)
    oval(this.head, '#895348', 0, -0.111, 0.146, 0.052, 0.012, 0.012)
    const cap = mesh(this.head, new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.60), hair, 0, 0.052, -0.014)
    cap.scale.set(0.181, 0.185, 0.18)
    oval(this.head, hair, 0, 0.005, -0.125, 0.15, 0.16, 0.066)
    if (style % 3 === 1) oval(this.head, hair, 0, 0.055, -0.20, 0.12, 0.12, 0.11)
    if (style % 3 === 2) {
      for (const side of [-1, 1]) {
        const frame = ring(this.head, '#584b3f', side * 0.072, 0.02, 0.177, 0.052, 0.009)
        frame.scale.y = 0.78
      }
      rod(this.head, '#584b3f', [-0.02, 0.025, 0.177], [0.02, 0.025, 0.177], 0.008)
    }
    this.upper.add(this.phone)
    this.phone.position.set(0, -0.19, 0.34)
    box(this.phone, '#29343d', 0, 0, 0, 0.14, 0.22, 0.035, 0.025)
    box(this.phone, '#82b9ae', 0, 0, -0.021, 0.11, 0.17, 0.008, 0.01)
    this.phone.visible = spec.persona === 'phone'
    this.upper.add(this.book)
    this.book.position.set(0, -0.25, 0.34)
    for (const side of [-1, 1]) {
      const page = new THREE.Group()
      page.position.x = side * 0.075
      page.rotation.z = side * 0.17
      this.book.add(page)
      box(page, '#815644', 0, 0, 0, 0.15, 0.025, 0.22, 0.008)
      box(page, '#eadcbb', 0, 0.018, 0, 0.14, 0.024, 0.20, 0.006)
    }
    this.book.visible = spec.persona === 'book'
    this.setPose(spec.pose === 'seated' ? 1 : 0)
  }

  faceWasHit(object: THREE.Object3D, point: THREE.Vector3) {
    let node: THREE.Object3D | null = object
    while (node && node !== this.head) node = node.parent
    return Boolean(node) && isFacePoint(this.head.worldToLocal(point.clone()))
  }

  flinch(amount: number) {
    this.body.rotation.x = -0.16 * amount
  }

  aimEyes(yaw: number, pitch: number, yawLimit = 0.23, pitchLimit = 0.16, blend = 1) {
    this.eyeYaw = THREE.MathUtils.lerp(this.eyeYaw, THREE.MathUtils.clamp(yaw, -yawLimit, yawLimit), blend)
    this.eyePitch = THREE.MathUtils.lerp(this.eyePitch, THREE.MathUtils.clamp(pitch, -pitchLimit, pitchLimit), blend)
    this.pupils.forEach((pupil, index) => {
      const side = index === 0 ? -1 : 1
      pupil.position.x = side * 0.069 + Math.sin(this.eyeYaw) * 0.043
      pupil.position.y = 0.020 - Math.sin(this.eyePitch) * 0.043
    })
  }

  aimEyesAt(target: THREE.Vector3, yawLimit = 0.23, pitchLimit = 0.16, blend = 1) {
    const origin = this.head.getWorldPosition(new THREE.Vector3())
    const local = target.clone().sub(origin).normalize()
      .applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion()).invert())
    this.aimEyes(Math.atan2(local.x, local.z), -Math.asin(THREE.MathUtils.clamp(local.y, -1, 1)), yawLimit, pitchLimit, blend)
  }

  gazeDirection() {
    const cp = Math.cos(this.eyePitch)
    return new THREE.Vector3(Math.sin(this.eyeYaw) * cp, -Math.sin(this.eyePitch), Math.cos(this.eyeYaw) * cp)
      .applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion()))
  }

  setStunned(stunned: boolean, time = 0) {
    this.stars.visible = stunned
    this.eyeWhites.forEach(eye => { eye.visible = !stunned })
    this.pupils.forEach(eye => { eye.visible = !stunned })
    this.closedLids.forEach(lid => { lid.visible = stunned })
    if (!stunned) return
    this.stars.children.forEach((star, index) => {
      const angle = time * 3 + index * Math.PI * 2 / 3
      star.position.set(Math.cos(angle) * 0.26, 0.69 + Math.sin(angle) * 0.045, Math.sin(angle) * 0.13)
      star.rotation.z = angle
    })
  }

  setSleeping(sleeping: boolean, time = 0, phase = 0) {
    this.sleepMark.visible = sleeping
    if (sleeping) {
      this.sleepMark.position.set(0.10 + Math.sin(time * 1.5 + phase) * 0.025,
        0.73 + Math.sin(time * 2 + phase) * 0.035, 0.04)
    }
  }

  gesture(time: number, intensity: number) {
    this.arms.forEach((arm, index) => {
      const side = index === 0 ? -1 : 1
      arm.rotation.z = side * intensity * (0.45 + 0.38 * Math.sin(time * 7 + index * 2))
      arm.rotation.x = intensity * (-0.55 + 0.25 * Math.cos(time * 6 + index))
    })
  }

  gripHandle() {
    this.gripping = false
    let best: { arm: number; target: THREE.Vector3; distance: number } | undefined
    for (let arm = 0; arm < 2; arm++) {
      const side = arm === 0 ? -1 : 1
      const shoulder = new THREE.Vector3(side * 0.20, 0, 0)
      const worldShoulder = this.upper.localToWorld(shoulder.clone())
      for (const handle of busHandles) {
        const world = new THREE.Vector3(handle.x, handle.y, handle.z)
        const distance = world.distanceTo(worldShoulder)
        if (distance < 0.84 && (!best || distance < best.distance))
          best = { arm, target: this.upper.worldToLocal(world), distance }
      }
    }
    if (!best) return false
    const side = best.arm === 0 ? -1 : 1
    const shoulder = new THREE.Vector3(side * 0.20, 0, 0)
    const direction = best.target.clone().sub(shoulder).normalize()
    const bend = new THREE.Vector3(0, -1, 0.35)
    bend.addScaledVector(direction, -bend.dot(direction)).normalize()
    const upperLength = 0.39, lowerLength = 0.41
    const reach = Math.min(best.distance, upperLength + lowerLength)
    const along = (upperLength ** 2 - lowerLength ** 2 + reach ** 2) / (2 * reach)
    const elbow = shoulder.clone().addScaledVector(direction, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2)))
    const grip = this.grips[best.arm]
    grip.upper(shoulder, elbow)
    grip.lower(elbow, best.target)
    grip.hand.position.copy(best.target)
    grip.group.visible = true
    this.arms[best.arm].visible = false
    this.gripping = true
    return true
  }

  setLean(side: number) {
    const hip = this.hips.position.y
    this.upper.rotation.set(Math.abs(side) * 0.20, 0, -side * 0.80)
    const offset = new THREE.Vector3(0, this.shoulderHeight - hip, 0)
      .applyQuaternion(this.upper.quaternion)
    this.upper.position.copy(offset)
    this.upper.position.y += hip
  }

  setPose(seated: number, walkPhase?: number) {
    const hip = 0.91 - 0.19 * seated
    const shoulder = 1.48 - 0.35 * seated
    this.shoulderHeight = shoulder
    this.upper.rotation.set(0, 0, 0)
    this.body.rotation.x = 0
    this.upper.position.set(0, shoulder, 0)
    this.hips.position.y = hip
    this.torso.position.y = (hip - shoulder) / 2
    this.torso.scale.y = (shoulder - hip) / 2 + 0.14
    this.gripping = false
    this.sleepMark.visible = false
    this.stars.visible = false
    this.grips.forEach(grip => { grip.group.visible = false })
    this.arms.forEach(arm => { arm.visible = true; arm.rotation.set(0, 0, 0) })
    this.legs.forEach((leg, index) => {
      const side = index === 0 ? -1 : 1
      const stride = walkPhase === undefined ? 0 : Math.sin(walkPhase + index * Math.PI) * 0.16
      const x = side * 0.13
      const knee = new THREE.Vector3(x, 0.49 + 0.05 * seated, 0.02 + 0.35 * seated + stride * 0.6)
      const ankle = new THREE.Vector3(x, 0.13 + Math.max(0, stride) * 0.12, 0.04 + 0.37 * seated + stride)
      leg.thigh(new THREE.Vector3(x, hip, 0), knee)
      leg.shin(knee, ankle)
      leg.foot.position.set(x, ankle.y - 0.025, ankle.z + 0.065)
    })
  }
}
