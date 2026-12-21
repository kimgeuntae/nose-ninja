export interface Score { id: string; name: string; city: string; picking: number }
export interface Ranking { entries: Score[]; rank?: number; cityRank?: number; shared: boolean }
const key = 'nose-ninja-scores-v1'
const endpoint = import.meta.env?.VITE_LEADERBOARD_URL?.replace(/\/$/, '')

export function rankTitle(seconds: number) {
  return seconds >= 120 ? '전설의 닌자' : seconds >= 60 ? '숙련 닌자'
    : seconds >= 30 ? '잠입 닌자' : seconds >= 10 ? '수습 닌자' : '신입 닌자'
}
export function cleanText(value: string, limit: number) {
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, limit)
}
export function sortScores(scores: Score[]) {
  return [...scores].sort((a, b) => b.picking - a.picking || a.id.localeCompare(b.id))
}
export function readScores(): Score[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(entries) ? entries.filter((s): s is Score =>
      s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.city === 'string' &&
      Number.isFinite(s.picking) && s.picking >= 0) : []
  } catch { return [] }
}
function localRanking(scores: Score[], id?: string, city?: string): Ranking {
  const sorted = sortScores(scores)
  const cityScores = city ? sorted.filter(s => s.city.toLocaleLowerCase() === city.toLocaleLowerCase()) : sorted
  const rank = sorted.findIndex(s => s.id === id)
  const cityRank = cityScores.findIndex(s => s.id === id)
  return { entries: cityScores, rank: rank < 0 ? undefined : rank + 1,
    cityRank: cityRank < 0 ? undefined : cityRank + 1, shared: false }
}
export async function submitScore(score: Score): Promise<Ranking> {
  const scores = [...readScores().filter(s => s.id !== score.id), score]
  try { localStorage.setItem(key, JSON.stringify(sortScores(scores))) } catch {
    if (!endpoint) throw new Error('이 기기에 기록을 저장하지 못했습니다.')
  }
  if (endpoint) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(score) })
    if (!response.ok) throw new Error('공용 랭킹 저장에 실패했습니다. 다시 시도해 주세요.')
    return { ...await response.json() as Omit<Ranking, 'shared'>, shared: true }
  }
  return localRanking(scores, score.id, score.city)
}
export async function getRanking(city?: string): Promise<Ranking> {
  if (endpoint) {
    const url = new URL(endpoint, window.location.href)
    if (city) url.searchParams.set('city', city)
    const response = await fetch(url)
    if (!response.ok) throw new Error('공용 랭킹을 불러오지 못했습니다.')
    return { ...await response.json() as Omit<Ranking, 'shared'>, shared: true }
  }
  return localRanking(readScores(), undefined, city)
}
export const sharedRankingConfigured = Boolean(endpoint)
