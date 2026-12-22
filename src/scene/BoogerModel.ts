import * as THREE from 'three'

const base = new THREE.MeshStandardMaterial({ color: '#a6ad54', roughness: 0.42 })
const dark = new THREE.MeshStandardMaterial({ color: '#88843f', roughness: 0.48 })
const shine = new THREE.MeshStandardMaterial({ color: '#c5c77a', roughness: 0.36 })
const sphere = new THREE.SphereGeometry(1, 14, 10)

export function makeBooger() {
  const group = new THREE.Group()
  const lumps: [number, number, number, number, number, number, THREE.Material][] = [
    [0, 0, 0, 0.78, 0.70, 0.68, base],
    [-0.48, 0.18, 0.05, 0.46, 0.43, 0.46, base],
    [0.40, -0.23, 0.08, 0.51, 0.45, 0.48, dark],
    [0.15, 0.43, -0.10, 0.45, 0.40, 0.42, base],
    [-0.22, 0.23, 0.49, 0.25, 0.20, 0.16, shine],
  ]
  for (const [x, y, z, sx, sy, sz, material] of lumps) {
    const lump = new THREE.Mesh(sphere, material)
    lump.position.set(x, y, z)
    lump.scale.set(sx, sy, sz)
    group.add(lump)
  }
  return group
}
