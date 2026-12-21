import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const materials = new Map<string, THREE.MeshStandardMaterial>()
export function material(color: string, roughness = 0.75, metalness = 0) {
  const key = color + roughness + metalness
  let m = materials.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness })
    materials.set(key, m)
  }
  return m
}
export function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: string | THREE.Material,
  x: number, y: number, z: number) {
  const obj = new THREE.Mesh(geometry, typeof color === 'string' ? material(color) : color)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
export function box(parent: THREE.Object3D, color: string, x: number, y: number, z: number,
  w: number, h: number, d: number, radius = 0.04) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2)), color, x, y, z)
}
const sphere = new THREE.SphereGeometry(1, 24, 16)
export function oval(parent: THREE.Object3D, color: string | THREE.Material,
  x: number, y: number, z: number, a: number, b: number, c: number) {
  const obj = mesh(parent, sphere, color, x, y, z)
  obj.scale.set(a, b, c)
  return obj
}
export function rod(parent: THREE.Object3D, color: string, a: number[], b: number[], r: number) {
  const start = new THREE.Vector3(...a as [number, number, number])
  const end = new THREE.Vector3(...b as [number, number, number])
  const v = end.clone().sub(start)
  const obj = mesh(parent, new THREE.CylinderGeometry(r, r, v.length(), 12), color,
    ...start.clone().addScaledVector(v, 0.5).toArray() as [number, number, number])
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
  return obj
}
export function ring(parent: THREE.Object3D, color: string, x: number, y: number, z: number, r: number, tube: number) {
  return mesh(parent, new THREE.TorusGeometry(r, tube, 10, 32), color, x, y, z)
}

export function roundedPlane(width: number, height: number, radius: number) {
  const x = width / 2, y = height / 2, r = Math.min(radius, x, y)
  const shape = new THREE.Shape()
  shape.moveTo(-x + r, -y)
  shape.lineTo(x - r, -y)
  shape.quadraticCurveTo(x, -y, x, -y + r)
  shape.lineTo(x, y - r)
  shape.quadraticCurveTo(x, y, x - r, y)
  shape.lineTo(-x + r, y)
  shape.quadraticCurveTo(-x, y, -x, y - r)
  shape.lineTo(-x, -y + r)
  shape.quadraticCurveTo(-x, -y, -x + r, -y)
  const geometry = new THREE.ShapeGeometry(shape, 12)
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, (position.getX(i) + x) / width, (position.getY(i) + y) / height)
  return geometry
}
