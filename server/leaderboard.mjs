import { createServer } from 'node:http'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const file = resolve(process.env.SCORE_FILE || 'data/scores.json')
let scores
try { scores = JSON.parse(await readFile(file, 'utf8')) } catch { scores = [] }
let writes = Promise.resolve()
const sorted = () => [...scores].sort((a, b) => b.picking - a.picking || a.id.localeCompare(b.id))
const clean = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n) : ''
function ranking(id, city) {
  const all = sorted()
  const inCity = city ? all.filter(s => s.city.toLocaleLowerCase() === city.toLocaleLowerCase()) : all
  const rank = all.findIndex(s => s.id === id), cityRank = inCity.findIndex(s => s.id === id)
  return { entries: inCity.slice(0, 100), rank: rank < 0 ? undefined : rank + 1, cityRank: cityRank < 0 ? undefined : cityRank + 1 }
}
const server = createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const send = (status, body) => { res.writeHead(status); res.end(JSON.stringify(body)) }
  const url = new URL(req.url || '/', 'http://localhost')
  if (req.method === 'OPTIONS') return send(204, {})
  if (url.pathname !== '/scores') return send(404, { error: 'Not found' })
  if (req.method === 'GET') return send(200, ranking(undefined, clean(url.searchParams.get('city'), 40)))
  if (req.method !== 'POST') return send(405, { error: 'Method not allowed' })
  try {
    let body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 4096) return send(413, { error: 'Request too large' })
    }
    const input = JSON.parse(body)
    const score = { id: clean(input.id, 80), name: clean(input.name, 16), city: clean(input.city, 40), picking: input.picking }
    if (!score.id || !score.name || !score.city || !Number.isFinite(score.picking) || score.picking < 0 || score.picking > 86400)
      return send(400, { error: 'Invalid score' })
    scores = [...scores.filter(s => s.id !== score.id), score]
    const snapshot = JSON.stringify(scores)
    writes = writes.catch(() => {}).then(async () => { await mkdir(dirname(file), { recursive: true }); await writeFile(file, snapshot) })
    await writes
    return send(200, ranking(score.id, score.city))
  } catch { return send(400, { error: 'Could not save score' }) }
})
server.listen(Number(process.env.PORT ?? 8787), () => console.log('Leaderboard listening on port ' + server.address().port))
