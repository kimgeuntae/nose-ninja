import * as THREE from 'three'
import { BusScene } from '../scene/BusScene'
import type { Passenger } from '../passengers/Passenger'
import { HandController } from '../player/HandController'
import { PlayerController } from '../player/PlayerController'
import { PassengerManager } from '../passengers/PassengerManager'
import { EventSystem, MirrorCheckSystem } from '../systems/EventSystem'
import { PickingTimeSystem, caughtPicking, difficulty, readBest, saveBest, mergeBest } from '../systems/RunSystems'
import { UI } from '../ui/UI'
import { BusAudio } from '../audio/BusAudio'
import { BoogerSystem } from '../player/BoogerSystem'
import { BoogerFlight } from '../scene/BoogerFlight'
import { EYE } from '../scene/BusScene'

type State = 'start' | 'playing' | 'over'

export class Game {
  private state: State = 'start'
  private bus = new BusScene()
  private hand = new HandController()
  private input = new PlayerController()
  private booger = new BoogerSystem()
  private flight = new BoogerFlight(this.bus.scene)
  private sound = new BusAudio()
  private passengers = new PassengerManager(this.bus, (x, z) => this.sound.step(x, z))
  private timer = new PickingTimeSystem()
  private mirrorCheck = new MirrorCheckSystem()
  private mirrorTarget = new THREE.WebGLRenderTarget(384, 120)
  private mirrorClock = 1
  private events = new EventSystem()
  private ui: UI
  private renderer: THREE.WebGLRenderer
  private best = readBest()
  private last = 0
  private wasPicking = false
  private lastEvent = ''
  private uiClock = 0
  constructor(root: HTMLElement) {
    this.ui = new UI(root, () => this.start(), on => { this.sound.setEnabled(on); if (on) this.sound.ping(660) })
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.autoClear = false
    this.mirrorTarget.texture.colorSpace = THREE.SRGBColorSpace
    this.mirrorTarget.texture.repeat.x = -1
    this.mirrorTarget.texture.offset.x = 1
    this.bus.setMirrorTexture(this.mirrorTarget.texture)
    this.ui.canvasHost.appendChild(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-label', '고정된 시내버스 1인칭 게임 화면')
    this.input.attach(() => this.state === 'playing')
    window.addEventListener('keydown', e => {
      if (this.state !== 'playing' || e.repeat || this.hand.busy) return
      if (e.code === 'KeyE') {
        const level = this.booger.level
        if (!this.booger.eat()) return
        this.input.dodge()
        this.hand.playAction('eat', level)
        this.sound.ping(330, 0.12)
      }
      if (e.code === 'KeyF') {
        const level = this.booger.level
        if (level <= 0) return
        const target = this.booger.canFlick ? this.passengers.findFlickTarget() : undefined
        const launched = target ? this.flight.launch(target) : this.flight.discard(level)
        if (!launched) return
        this.booger.flick()
        this.input.dodge()
        this.hand.playAction('flick', 1)
      }
    })
    window.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => { this.last = 0; this.input.reset(); this.sound.setPaused(document.hidden) })
    this.resize()
    this.ui.showStart(this.best)
    requestAnimationFrame(t => this.frame(t))
  }
  private resize() {
    const w = window.innerWidth, h = window.innerHeight
    this.renderer.setSize(w, h)
    this.bus.resize(w, h)
    this.hand.resize(w / h, h, document.querySelector<HTMLElement>('.controls')!.offsetHeight)

  }
  private start() {
    this.timer = new PickingTimeSystem()
    this.mirrorCheck = new MirrorCheckSystem()
    this.mirrorClock = 1
    this.events = new EventSystem()
    this.bus.setHijacked(false)
    this.booger.clear()
    this.flight.clear()
    if (this.state === 'over') this.passengers.reset()
    this.bus.clearDetection()
    this.input.reset()
    this.wasPicking = false
    this.lastEvent = ''
    this.state = 'playing'
    this.ui.playing()
    this.sound.ping(520)
  }
  private finish(watcher: Passenger | null, mirror: boolean, evidence = false) {
    this.state = 'over'
    this.input.reset()
    this.flight.clear()
    this.best = mergeBest(this.best, this.timer.stats)
    saveBest(this.best)
    const detectedOnLeft = this.bus.markDetection(mirror ? null : watcher)
    const reason = evidence ? '손에 묻은 코딱지를 승객에게 들켰습니다.' : mirror
      ? '버스 기사가 룸미러로 모든 것을 목격했습니다.'
      : watcher?.spec.persona === 'sleepy'
        ? '방금 깨어난 승객에게 들켰습니다.'
        : '승객이 코를 파는 모습을 목격했습니다!'
    this.ui.gameOver(this.timer.stats, this.best, reason, detectedOnLeft)
    this.sound.ping(180, 0.4)
  }
  private frame(t: number) {
    const dt = this.last ? Math.min(0.05, Math.max(0, (t - this.last) / 1000)) : 0
    this.last = t
    if (!document.hidden) {
      const requested = this.state === 'playing' && this.input.picking && !this.hand.busy
      this.bus.updateEnvironment(dt)
      this.bus.updateDetection(dt)
      this.hand.update(dt, requested, this.input.urgent, this.booger.level)
      const picking = this.state === 'playing' && this.hand.contact && !this.hand.busy
      if (this.state === 'playing') {
        this.timer.update(dt, picking)
        this.booger.update(dt, picking)
        this.flight.update(dt, p => this.passengers.canHit(p), p => {
          this.passengers.stun(p)
          this.sound.ping(740, 0.2)
        })
        this.mirrorCheck.update(dt, this.timer.stats.picking)
        const d = difficulty(this.timer.stats.elapsed)
        this.events.update(dt, d.eventInterval, this.timer.stats.elapsed, this.passengers.hasDrunk)
        this.bus.setHijacked(this.events.hijacked)
        const driverWatching = this.bus.updateDriver(dt, this.mirrorCheck.active, this.mirrorCheck.elapsed)
        const eventId = this.events.current?.id
        const watcher = this.passengers.update(dt, this.timer.stats.elapsed, d.capacity, this.timer.stats.picking, eventId)
        if (picking && !this.wasPicking) this.sound.ping(430, 0.07)
        if (eventId && eventId !== this.lastEvent) {
          if (eventId === 'brake') this.sound.brake()
          else this.sound.ping(620, 0.18)
        }
        this.lastEvent = eventId ?? ''
        const evidenceWatcher = !picking && this.booger.visibleEvidence
          ? this.passengers.evidenceWatcher(EYE.clone().add(new THREE.Vector3(0.22, -0.20, -0.40))) : undefined
        if (caughtPicking(picking, watcher !== null, driverWatching) || evidenceWatcher) {
          this.finish(evidenceWatcher ?? watcher, !evidenceWatcher && watcher === null && driverWatching, Boolean(evidenceWatcher))
        }
        this.wasPicking = picking
        this.uiClock += dt
        if (this.uiClock >= 0.08 && this.state === 'playing') {
          this.ui.update(this.timer.stats, picking, this.events.current)
          this.ui.updateBooger(this.booger.level)
          this.uiClock = 0
        }
      } else {
        this.bus.updateDriver(dt, false)
        if (this.state === 'start') this.passengers.update(dt, 0, 5, 0)
      }
      this.flight.preview(this.state === 'playing' && this.booger.canFlick ? this.passengers.findFlickTarget() : undefined, this.bus.camera)
      const doors = this.passengers.doors
      this.bus.updateDoors(dt, doors)
      this.sound.update(dt, picking, doors, this.state === 'playing')
      this.mirrorClock += dt
      if (this.mirrorClock >= (this.mirrorCheck.active ? 0.06 : 0.4)) {
        this.mirrorClock = 0
        this.bus.setMirrorVisible(false)
        this.renderer.setRenderTarget(this.mirrorTarget)
        this.renderer.clear()
        this.renderer.render(this.bus.scene, this.bus.mirrorCamera)
        this.renderer.setRenderTarget(null)
        this.bus.setMirrorVisible(true)
      }
      this.renderer.clear()
      this.renderer.render(this.bus.scene, this.bus.camera)
      this.renderer.clearDepth()
      this.renderer.render(this.hand.scene, this.hand.camera)
    }
    requestAnimationFrame(next => this.frame(next))
  }
}
