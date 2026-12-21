import { formatTime } from '../systems/RunSystems'
import { locateCity } from './CityLocator'
import { getRanking, rankTitle, readScores, sharedRankingConfigured, submitScore, type Score } from './Leaderboard'

export class RankingUI {
  private result?: Score
  private dialog: HTMLDialogElement
  private form: HTMLFormElement
  private name: HTMLInputElement
  private city: HTMLInputElement
  private status: HTMLElement
  private entries: Score[] = []
  private page = 0
  private request = 0
  private focusedId?: string
  private readonly pageSize = 50
  constructor(private root: HTMLElement) {
    const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
    this.dialog = find<HTMLDialogElement>('.ranking-dialog')
    this.form = find<HTMLFormElement>('.score-form')
    this.name = find<HTMLInputElement>('#score-name')
    this.city = find<HTMLInputElement>('#score-city')
    this.status = find<HTMLElement>('#score-status')
    find<HTMLButtonElement>('.locate').addEventListener('click', async () => {
      this.status.textContent = '도시를 확인하고 있습니다.'
      try {
        this.city.value = await locateCity()
        this.status.textContent = '도시를 확인했습니다. 제출할 도시를 수정할 수 있습니다.'
      } catch (error) { this.status.textContent = error instanceof Error ? error.message : '도시를 확인하지 못했습니다.' }
    })
    this.form.addEventListener('submit', async e => {
      e.preventDefault()
      if (!this.result) return
      const name = this.name.value.trim(), city = this.city.value.trim()
      if (!name || !city) { this.status.textContent = '이름과 도시를 입력해 주세요.'; return }
      const result = { ...this.result, name, city }
      const submit = this.form.querySelector<HTMLButtonElement>('[type="submit"]')!
      submit.disabled = true
      try {
        const ranking = await submitScore(result)
        if (this.result?.id !== result.id) return
        this.status.textContent = `${ranking.shared ? '공용' : '이 기기'} 전체 ${ranking.rank ?? '–'}위 · ${city} ${ranking.cityRank ?? '–'}위`
        this.openRanking(result.id)
      } catch (error) {
        this.status.textContent = error instanceof Error ? error.message : '랭킹 저장에 실패했습니다.'
      } finally { submit.disabled = false }
    })
    find<HTMLButtonElement>('.open-ranking').addEventListener('click', () => this.openRanking())
    find<HTMLButtonElement>('.result-ranking').addEventListener('click', () => this.openRanking())
    find<HTMLButtonElement>('.rank-prev').addEventListener('click', () => { this.page--; this.renderPage() })
    find<HTMLButtonElement>('.rank-next').addEventListener('click', () => { this.page++; this.renderPage() })
    find<HTMLButtonElement>('.close-ranking').addEventListener('click', () => this.dialog.close())
    find<HTMLButtonElement>('.all-ranks').addEventListener('click', () => { void this.showRanking(false) })
    find<HTMLButtonElement>('.city-ranks').addEventListener('click', () => { void this.showRanking(true) })
  }
  setResult(picking: number) {
    const previous = readScores()[0]
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
    this.result = { id, name: '', city: '', picking }
    this.name.value = previous?.name ?? ''
    this.city.value = previous?.city ?? ''
    this.status.textContent = sharedRankingConfigured ? '이름과 도시를 공용 랭킹에 제출합니다.' : '현재 기록은 이 기기에 저장됩니다.'
    this.root.querySelector('#result-rank')!.textContent = rankTitle(picking)
  }
  private openRanking(focusedId?: string) {
    if (!this.dialog.open) this.dialog.showModal()
    void this.showRanking(false, focusedId)
  }
  private renderPage() {
    const list = this.root.querySelector<HTMLElement>('.ranking-list')!
    const pages = Math.max(1, Math.ceil(this.entries.length / this.pageSize))
    this.page = Math.max(0, Math.min(this.page, pages - 1))
    const start = this.page * this.pageSize
    list.replaceChildren()
    for (const [index, score] of this.entries.slice(start, start + this.pageSize).entries()) {
      const row = document.createElement('li')
      if (score.id === this.focusedId) {
        row.classList.add('own-rank')
        row.setAttribute('aria-current', 'true')
      }
      row.textContent = `${start + index + 1}위 · ${score.name} · ${score.city} · ${formatTime(score.picking)}`
      list.append(row)
    }
    this.root.querySelector('.rank-page')!.textContent = `${this.page + 1} / ${pages} · 총 ${this.entries.length}개`
    this.root.querySelector<HTMLButtonElement>('.rank-prev')!.disabled = this.page === 0
    this.root.querySelector<HTMLButtonElement>('.rank-next')!.disabled = this.page >= pages - 1
  }
  private async showRanking(cityOnly: boolean, focusedId?: string) {
    const request = ++this.request
    const status = this.root.querySelector<HTMLElement>('.ranking-status')!
    const city = this.city.value.trim() || readScores()[0]?.city
    if (cityOnly && !city) {
      this.entries = []
      this.renderPage()
      status.textContent = '먼저 결과 화면에서 도시를 입력해 주세요.'
      return
    }
    status.textContent = '랭킹을 불러오는 중입니다.'
    this.entries = []
    this.page = 0
    this.focusedId = focusedId
    this.renderPage()
    try {
      const ranking = await getRanking(cityOnly ? city : undefined)
      if (request !== this.request) return
      status.textContent = `${ranking.shared ? '공용 랭킹' : '이 기기 랭킹'} · ${cityOnly ? city : '전체'}`
      this.entries = ranking.entries
      const focusedIndex = focusedId ? this.entries.findIndex(score => score.id === focusedId) : -1
      this.page = focusedIndex < 0 ? 0 : Math.floor(focusedIndex / this.pageSize)
      this.renderPage()
      if (!ranking.entries.length) status.textContent += ' · 아직 기록이 없습니다.'
    } catch {
      if (request === this.request) {
        this.entries = []
        this.renderPage()
        status.textContent = '랭킹을 불러오지 못했습니다.'
      }
    }
  }
}
