import * as THREE from 'three'
import { box, mesh, oval, ring, rod } from '../scene/geometry'

export type Persona = 'phone' | 'window' | 'observer' | 'sleepy' | 'skeptic'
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
}
export class Passenger {
  readonly root = new THREE.Group()
  readonly head = new THREE.Group()
  readonly spec: PassengerSpec
  readonly phone: THREE.Group = new THREE.Group()
  readonly body = new THREE.Group()
  readonly target = new THREE.Vector3()
  constructor(spec: PassengerSpec) {
    this.spec = spec
    const { skin, coat, hair, pose, style } = spec
    this.root.position.set(spec.x, 0, spec.z)
    this.root.rotation.y = spec.yaw
    this.root.add(this.body)
    const seated = pose === 'seated'
    const shoulder = seated ? 1.13 : 1.48
    const hip = seated ? 0.72 : 0.91
    const headY = shoulder + 0.31
    const trousers = ['#303d50', '#383842', '#354944'][style % 3]
    oval(this.body, coat, 0, (shoulder + hip) / 2, 0, 0.26, (shoulder - hip) / 2 + 0.14, 0.17)
    oval(this.body, trousers, 0, hip, 0, 0.23, 0.14, 0.17)
    rod(this.body, skin, [0, shoulder + 0.04, 0], [0, shoulder + 0.16, 0], 0.085)
    // Jacket lapels and a contrasting shirt make silhouettes readable at a distance.
    if (style % 2 === 0) {
      oval(this.body, '#e5d7b8', 0, shoulder - 0.06, 0.145, 0.075, 0.15, 0.025)
      for (let j = 0; j < 3; j++) oval(this.body, '#bba57d', 0.075, shoulder - 0.15 - j * 0.085, 0.145, 0.015, 0.015, 0.012)
    }
    for (const side of [-1, 1]) {
      const elbow = [side * 0.27, shoulder - 0.24, 0.08]
      const hand = spec.persona === 'phone' ? [side * 0.10, shoulder - 0.23, 0.31] : [side * 0.20, hip + 0.01, 0.18]
      rod(this.body, coat, [side * 0.20, shoulder, 0], elbow, 0.087)
      rod(this.body, coat, elbow, hand, 0.073)
      oval(this.body, skin, ...hand as [number, number, number], 0.07, 0.075, 0.065)
      const knee = seated ? [side * 0.13, 0.54, 0.37] : [side * 0.13, 0.49, 0.02]
      const ankle = seated ? [side * 0.13, 0.13, 0.41] : [side * 0.13, 0.13, 0.04]
      rod(this.body, trousers, [side * 0.13, hip, 0], knee, 0.105)
      rod(this.body, trousers, knee, ankle, 0.085)
      oval(this.body, '#343039', side * 0.13, 0.105, ankle[2] + 0.065, 0.10, 0.08, 0.19)
    }
    this.body.add(this.head)
    this.head.position.y = headY
    oval(this.head, skin, 0, 0, 0, 0.174, 0.222, 0.17)
    for (const side of [-1, 1]) {
      oval(this.head, skin, side * 0.17, -0.025, 0, 0.04, 0.065, 0.044)
      oval(this.head, '#f6e5cb', side * 0.069, 0.022, 0.145, 0.050, 0.034, 0.028)
      oval(this.head, '#342b28', side * 0.069, 0.020, 0.167, 0.021, 0.027, 0.014)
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
    this.body.add(this.phone)
    this.phone.position.set(0, shoulder - 0.19, 0.34)
    box(this.phone, '#29343d', 0, 0, 0, 0.14, 0.22, 0.035, 0.025)
    box(this.phone, '#82b9ae', 0, 0, -0.021, 0.11, 0.17, 0.008, 0.01)
    this.phone.visible = spec.persona === 'phone'
    if (pose === 'standing') {
      // Raised arm holding the overhead rail.
      rod(this.body, coat, [0.2, shoulder, 0], [0.30, shoulder + 0.25, 0.02], 0.083)
      rod(this.body, skin, [0.30, shoulder + 0.25, 0.02], [0.27, 2.15, 0.01], 0.058)
      oval(this.body, skin, 0.27, 2.15, 0.01, 0.065, 0.08, 0.065)
    }
  }
}
