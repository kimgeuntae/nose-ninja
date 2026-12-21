import * as THREE from 'three'

export class DetectionMarker {
  readonly sprite: THREE.Sprite
  private age = 0
  private size = 0.4

  constructor(scene: THREE.Scene) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!
    ctx.shadowColor = '#541b17'
    ctx.shadowBlur = 8
    ctx.fillStyle = '#d93429'
    ctx.beginPath()
    ctx.arc(64, 55, 43, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(47, 86)
    ctx.lineTo(64, 116)
    ctx.lineTo(81, 86)
    ctx.closePath()
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#ffd3aa'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(64, 55, 42, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#fff4df'
    ctx.font = '900 65px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('!', 64, 58)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture, depthTest: false, depthWrite: false, transparent: true,
    }))
    this.sprite.visible = false
    this.sprite.renderOrder = 20
    scene.add(this.sprite)
  }

  show(head: THREE.Object3D, eye: THREE.Vector3) {
    head.getWorldPosition(this.sprite.position)
    this.sprite.position.y += 0.34
    this.size = THREE.MathUtils.clamp(this.sprite.position.distanceTo(eye) * 0.055, 0.32, 0.65)
    this.age = 0
    this.sprite.visible = true
    this.update(0)
  }

  update(dt: number) {
    if (!this.sprite.visible) return
    this.age += dt
    const pop = this.age < 0.24 ? 0.55 + 0.45 * Math.sin(this.age / 0.24 * Math.PI / 2) : 1
    const scale = this.size * pop * (1 + 0.045 * Math.sin(this.age * 5))
    this.sprite.scale.set(scale, scale, 1)
  }

  clear() { this.sprite.visible = false }
}
