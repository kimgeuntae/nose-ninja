import { formatTime, type BestRecords, type RunStats } from '../systems/RunSystems'
import type { BusEvent } from '../systems/EventSystem'

const emblem = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M24 3 42 12v20L24 45 6 32V12z"/><path fill="#1d3029" d="M10 18c9-5 19-5 28 0l-3 8c-8-3-14-3-22 0z"/><path fill="#f2e6cc" d="m14 19 8 2-5 2zm20 0-8 2 5 2z"/><path fill="#1d3029" d="m24 24-4 8 4 3 4-3z"/></svg>`
const speaker = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 5 6m0-6-5 6"/></svg>`
const loud = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></svg>`

export class UI {
  readonly canvasHost: HTMLElement
  private root: HTMLElement
  private startPanel: HTMLElement
  private overPanel: HTMLElement
  private hud: HTMLElement
  private soundButton: HTMLButtonElement
  private soundOn = false
  constructor(root: HTMLElement, onStart: () => void, onSound: (on: boolean) => void) {
    this.root = root
    root.innerHTML = `
      <main class="game-shell">
        <div class="world" id="world"></div>
        <div class="atmosphere" aria-hidden="true"></div>
        <div class="danger-wash" aria-hidden="true"></div>
        <header class="topbar">
          <div class="brand"><span class="brand-icon">${emblem}</span><span>TRANSIT <b>ARCADE</b></span></div>
          <div class="route"><span class="route-num">09</span><span>CITY BUS <i></i> NIGHT SHIFT</span></div>
          <button class="sound" type="button" aria-label="소리 켜기" aria-pressed="false">${speaker}<span>음소거</span></button>
        </header>
        <section class="start-panel panel">
          <div class="eyebrow"><span class="dot"></span> STEALTH SURVIVAL <span class="slash">/</span> 001</div>
          <h1>NOSE<br><span>NINJA</span><b class="title-mark">✦</b></h1>
          <p class="tagline">Stay Sharp. Stay Sneaky.<br>Don't Get Caught.</p>
          <p class="description">승객의 시선을 피해 몰래 코를 파세요.<br>오래 버틸수록 버스는 더 위험해집니다.</p>
          <button class="primary start" type="button"><span>START GAME</span><span class="arrow">↗</span></button>
          <div class="best-start"></div>
        </section>
        <section class="hud" hidden>
          <div class="hud-stats">
            <div class="stat main-stat"><span class="label">TOTAL PICKING TIME</span><strong id="pick-time">00:00.0</strong></div>
            <div class="stat"><span class="label">SURVIVAL</span><strong id="survive-time">00:00.0</strong></div>
          </div>
          <div class="suspicion"><div class="gauge-heading"><span class="label">SUSPICION</span><b id="susp-value">0%</b></div>
            <div class="track"><div id="gauge-fill"></div></div><div id="risk-label">안전</div>
          </div>
          <div class="event-pill"><span class="dot"></span><span id="event-text">평온한 주행</span></div>
          <div class="pick-status" id="pick-status">손 내림 · READY</div>
        </section>
        <section class="over-panel panel" hidden>
          <div class="eyebrow"><span class="dot"></span> RUN SUMMARY</div>
          <h2>NOSE NINJA<br><span>GAME OVER</span></h2>
          <p id="reason"></p>
          <div class="result-main"><span class="label">TOTAL NOSE PICKING TIME</span><strong id="result-pick"></strong></div>
          <div class="result-grid">
            <div><span class="label">생존 시간</span><b id="result-survive"></b></div>
            <div><span class="label">코 파기 횟수</span><b id="result-sessions"></b></div>
            <div><span class="label">최장 연속</span><b id="result-longest"></b></div>
          </div>
          <div class="best-over"></div>
          <button class="primary retry" type="button"><span>RETRY</span><span class="arrow">↗</span></button>
        </section>
        <footer class="controls">
          <span class="controls-title">CONTROLS</span>
          <span class="control"><kbd>SPACE</kbd><span>또는</span><kbd>좌클릭</kbd><b>누르고 있기 · 코 파기</b></span>
          <span class="control"><kbd>우클릭</kbd><b>긴급 손 내리기</b></span>
          <span class="footer-end">NOSE NINJA <i>●</i> V1.0</span>
        </footer>
      </main>`
    this.canvasHost = root.querySelector('#world')!
    this.startPanel = root.querySelector('.start-panel')!
    this.overPanel = root.querySelector('.over-panel')!
    this.hud = root.querySelector('.hud')!
    this.soundButton = root.querySelector('.sound')!
    root.querySelector('.start')!.addEventListener('click', onStart)
    root.querySelector('.retry')!.addEventListener('click', onStart)
    this.soundButton.addEventListener('click', () => {
      this.soundOn = !this.soundOn
      this.soundButton.innerHTML = `${this.soundOn ? loud : speaker}<span>${this.soundOn ? '소리 켬' : '음소거'}</span>`
      this.soundButton.setAttribute('aria-pressed', String(this.soundOn))
      this.soundButton.setAttribute('aria-label', this.soundOn ? '소리 끄기' : '소리 켜기')
      onSound(this.soundOn)
    })
  }
  private set(id: string, value: string) { this.root.querySelector(id)!.textContent = value }
  showStart(best: BestRecords) {
    this.startPanel.hidden = false
    this.overPanel.hidden = true
    this.hud.hidden = true
    this.root.querySelector('.best-start')!.textContent = best.picking ? `PERSONAL BEST  ·  ${formatTime(best.picking)}` : 'PERSONAL BEST  ·  첫 기록에 도전하세요'
  }
  playing() { this.startPanel.hidden = true; this.overPanel.hidden = true; this.hud.hidden = false }
  update(stats: RunStats, suspicion: number, picking: boolean, event: BusEvent | null) {
    this.set('#pick-time', formatTime(stats.picking))
    this.set('#survive-time', formatTime(stats.survival))
    this.set('#susp-value', Math.floor(suspicion) + '%')
    this.set('#risk-label', suspicion >= 85 ? '발각 직전' : suspicion >= 60 ? '위험' : suspicion >= 30 ? '주의' : '안전')
    this.set('#event-text', event?.label ?? '평온한 주행')
    this.set('#pick-status', picking ? '● 코 파는 중' : '손 내림 · READY')
    const fill = this.root.querySelector<HTMLElement>('#gauge-fill')!
    fill.style.width = suspicion + '%'
    this.root.querySelector<HTMLElement>('.game-shell')!.style.setProperty('--danger', String(Math.max(0, (suspicion - 50) / 50)))
    this.hud.dataset.risk = suspicion >= 60 ? 'high' : 'low'
  }
  gameOver(stats: RunStats, best: BestRecords, reason: string) {
    this.hud.hidden = true
    this.overPanel.hidden = false
    this.root.querySelector<HTMLElement>('.game-shell')!.style.setProperty('--danger', '0')
    this.set('#reason', reason)
    this.set('#result-pick', formatTime(stats.picking))
    this.set('#result-survive', formatTime(stats.survival))
    this.set('#result-sessions', String(stats.sessions))
    this.set('#result-longest', formatTime(stats.longest))
    this.root.querySelector('.best-over')!.textContent = `PERSONAL BEST · 누적 ${formatTime(best.picking)} / 연속 ${formatTime(best.longest)} / 생존 ${formatTime(best.survival)}`
  }
}
