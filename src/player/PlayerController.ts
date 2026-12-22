export class PlayerController {
  private space = false
  private mouse = false
  private blocked = false
  urgent = false
  lastDevice: 'mouse' | 'keyboard' = 'keyboard'
  get picking() { return !this.blocked && (this.space || this.mouse) }
  private releaseBlock() {
    if (!this.space && !this.mouse) this.blocked = false
  }
  setSpace(down: boolean) {
    if (down) this.lastDevice = 'keyboard'
    this.space = down
    if (down && !this.blocked) this.urgent = false
    this.releaseBlock()
  }
  setMouse(down: boolean) {
    if (down) this.lastDevice = 'mouse'
    this.mouse = down
    if (down && !this.blocked) this.urgent = false
    this.releaseBlock()
  }
  dodge() { this.blocked = true; this.urgent = true; this.releaseBlock() }
  reset() { this.space = false; this.mouse = false; this.blocked = false; this.urgent = false }
  attach(isPlaying: () => boolean, isAiming: () => boolean) {
    window.addEventListener('keydown', e => {
      if (e.code === 'Space' && isPlaying() && !isAiming()) {
        e.preventDefault()
        if (!e.repeat) this.setSpace(true)
      }
    })
    window.addEventListener('keyup', e => { if (e.code === 'Space') this.setSpace(false) })
    window.addEventListener('mousedown', e => {
      if (!isPlaying() || isAiming() || (e.target as HTMLElement).closest('button')) return
      if (e.button === 0) this.setMouse(true)
      if (e.button === 2) this.dodge()
    })
    window.addEventListener('mouseup', e => { if (e.button === 0) this.setMouse(false) })
    window.addEventListener('contextmenu', e => { if (isPlaying()) e.preventDefault() })
    window.addEventListener('blur', () => this.reset())
  }
}
