import * as THREE from 'three'
import { makeBooger } from './BoogerModel'

interface Splat {
  mesh: THREE.Group
  surface: THREE.Object3D
  point: THREE.Vector3
  normal: THREE.Vector3
}

// Keep attachments in surface coordinates so they move with passengers and doors.
export class BoogerSplats {
  readonly root = new THREE.Group()
  private splats: Splat[] = []
  private normalMatrix = new THREE.Matrix3()
  private readonly forward = new THREE.Vector3(0, 0, 1)
  private readonly normal = new THREE.Vector3()

  constructor(scene: THREE.Scene) {
    this.root.userData.flickEffect = true
    scene.add(this.root)
  }

  add(hit: THREE.Intersection, level: number) {
    if (!hit.face) return
    const surface = hit.object
    surface.updateWorldMatrix(true, false)
    const point = surface.worldToLocal(hit.point.clone())
    const normal = hit.face.normal.clone()
    const mesh = makeBooger()
    const size = 0.045 + level * 0.10
    mesh.scale.set(size, size, size * 0.55)
    this.root.add(mesh)
    const splat = { mesh, surface, point, normal }
    this.splats.push(splat)
    this.place(splat)
  }

  private place(splat: Splat) {
    splat.surface.updateWorldMatrix(true, false)
    this.normal.copy(splat.normal)
      .applyMatrix3(this.normalMatrix.getNormalMatrix(splat.surface.matrixWorld)).normalize()
    splat.mesh.position.copy(splat.point).applyMatrix4(splat.surface.matrixWorld)
      .addScaledVector(this.normal, 0.008)
    splat.mesh.quaternion.setFromUnitVectors(this.forward, this.normal)
  }

  update(scene: THREE.Scene) {
    for (let i = this.splats.length - 1; i >= 0; i--) {
      const splat = this.splats[i]
      let node: THREE.Object3D | null = splat.surface
      while (node && node !== scene) node = node.parent
      if (!node) {
        this.root.remove(splat.mesh)
        this.splats.splice(i, 1)
      } else this.place(splat)
    }
  }

  clear() {
    this.root.clear()
    this.splats.length = 0
  }
}
