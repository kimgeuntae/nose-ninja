import { formatTime, type BestRecords, type RunStats } from '../systems/RunSystems'
import type { BusEvent } from '../systems/EventSystem'
import { RankingUI } from '../leaderboard/RankingUI'
import { EVIDENCE_LEVEL, FLICK_LEVEL } from '../player/BoogerSystem'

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
  private ranking: RankingUI
  private noticeTimer?: number
  constructor(root: HTMLElement, onStart: () => void, onSound: (on: boolean) => void) {
    this.root = root
    root.innerHTML = `
      <main class="game-shell">
        <div class="world" id="world"></div>
        <div class="atmosphere" aria-hidden="true"></div>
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
          <button class="open-ranking secondary" type="button">랭킹 보기</button>
        </section>
        <section class="hud" hidden>
          <div class="hud-stats">
            <div class="stat main-stat"><span class="label">TOTAL PICKING TIME</span><strong id="pick-time">00:00.0</strong></div>
          </div>
          <div class="booger-meter">
            <span class="label">손가락의 코딱지</span>
            <div class="booger-track" role="progressbar" aria-label="코딱지 크기" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="booger-fill"></div></div>
            <small id="booger-state">깨끗함</small>
          </div>
          <div class="action-notice" role="status" hidden></div>
          <div class="aim-panel" hidden>
            <span class="label">날리기 파워</span>
            <div class="aim-track"><div class="aim-fill"></div></div>
            <small class="aim-help">누르고 놓으면 발사 · 우클릭 또는 Esc 취소</small>
          </div>
          <div class="event-pill"><span class="dot"></span><span id="event-text">평온한 주행</span></div>
          <div class="pick-status" id="pick-status">손 내림 · READY</div>
        </section>
        <div class="aim-crosshair" aria-hidden="true" hidden></div>
        <section class="over-panel panel" hidden>
          <div class="eyebrow"><span class="dot"></span> RUN SUMMARY</div>
          <h2>NOSE NINJA<br><span>GAME OVER</span></h2>
          <p id="reason"></p>
          <div class="result-main"><span class="label">TOTAL NOSE PICKING TIME</span><strong id="result-pick"></strong></div>
          <div class="best-over"></div>
          <div class="rank-title">RANK · <b id="result-rank"></b></div>
          <form class="score-form">
            <label>이름 또는 이니셜<input id="score-name" maxlength="16" required autocomplete="nickname"></label>
            <label>도시<input id="score-city" maxlength="40" required></label>
            <div class="score-actions"><button class="locate secondary" type="button">GPS로 도시 찾기</button><button class="secondary" type="submit">기록 등록</button></div>
            <small id="score-status" role="status"></small>
          </form>
          <button class="result-ranking secondary" type="button">전체 랭킹 보기</button>
          <button class="primary retry" type="button"><span>RETRY</span><span class="arrow">↗</span></button>
        </section>
        <dialog class="ranking-dialog">
          <h2>RANKING</h2>
          <div class="score-actions"><button class="all-ranks secondary" type="button">전체</button><button class="city-ranks secondary" type="button">내 도시</button><button class="close-ranking secondary" type="button">닫기</button></div>
          <p class="ranking-status" role="status"></p><ol class="ranking-list"></ol>
          <div class="ranking-pages"><button class="rank-prev secondary" type="button">이전</button><span class="rank-page"></span><button class="rank-next secondary" type="button">다음</button></div>
        </dialog>
        <footer class="controls">
          <span class="controls-title">CONTROLS</span>
          <span class="control"><kbd>SPACE</kbd><span>또는</span><kbd>좌클릭</kbd><b>누르고 있기 · 코 파기</b></span>
          <span class="control"><kbd>우클릭</kbd><b>긴급 손 내리기</b></span>
          <span class="control"><kbd>E</kbd><b>먹기</b><kbd>F</kbd><b>조준</b></span>
          <span class="footer-end">NOSE NINJA <i>●</i> V1.0</span>
        </footer>
      </main>`
    this.ranking = new RankingUI(root)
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
  update(stats: RunStats, picking: boolean, event: BusEvent | null) {
    this.set('#pick-time', formatTime(stats.picking))
    this.set('#event-text', event?.label ?? '평온한 주행')
    this.set('#pick-status', picking ? '● 코 파는 중' : '손 확인 · READY')
  }
  updateBooger(level: number) {
    const percent = Math.round(level * 100)
    this.root.querySelector<HTMLElement>('.booger-fill')!.style.width = `${percent}%`
    this.root.querySelector('.booger-track')!.setAttribute('aria-valuenow', String(percent))
    this.root.querySelector<HTMLElement>('.booger-meter')!.classList.toggle('evidence', level >= EVIDENCE_LEVEL)
    this.set('#booger-state', level >= FLICK_LEVEL ? '큰 코딱지 · F 조준'
      : level >= EVIDENCE_LEVEL ? '손의 흔적 노출 · E 먹기' : level > 0 ? '쌓이는 중 · E 먹기 · F 조준' : '깨끗함')
  }
  updateAim(position?: { x: number; y: number }, power = 0, charging = false) {
    const panel = this.root.querySelector<HTMLElement>('.aim-panel')!
    const crosshair = this.root.querySelector<HTMLElement>('.aim-crosshair')!
    panel.hidden = !position
    crosshair.hidden = !position
    this.root.querySelector('.game-shell')!.classList.toggle('aiming', Boolean(position))
    if (!position) return
    crosshair.style.left = `${Math.max(0, Math.min(100, (position.x + 1) * 50))}%`
    crosshair.style.top = `${Math.max(0, Math.min(100, (1 - position.y) * 50))}%`
    panel.querySelector<HTMLElement>('.aim-fill')!.style.width = `${Math.round(power * 100)}%`
    panel.querySelector('.aim-help')!.textContent = charging
      ? `파워 ${Math.round(power * 100)}% · 놓으면 발사`
      : '클릭 또는 Space를 누르세요 · 방향키로 각도 조절'
  }
  notice(message: string) {
    const notice = this.root.querySelector<HTMLElement>('.action-notice')!
    notice.textContent = message
    notice.hidden = false
    window.clearTimeout(this.noticeTimer)
    this.noticeTimer = window.setTimeout(() => { notice.hidden = true }, 2200)
  }
  gameOver(stats: RunStats, best: BestRecords, reason: string, detectedOnLeft: boolean) {
    this.hud.hidden = true
    this.ranking.setResult(stats.picking)
    this.overPanel.hidden = false
    this.overPanel.classList.toggle('panel-right', detectedOnLeft)
    this.set('#reason', reason)
    this.set('#result-pick', formatTime(stats.picking))
    this.root.querySelector('.best-over')!.textContent = `PERSONAL BEST · ${formatTime(best.picking)}`
  }
}
