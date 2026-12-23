import test from 'node:test'
import assert from 'node:assert/strict'
import { PickingTimeSystem, caughtPicking, difficulty, mergeBest, formatTime } from '../src/systems/RunSystems.ts'
import { PlayerController } from '../src/player/PlayerController.ts'
import { EventSystem, MirrorCheckSystem, mirrorPose, MIRROR_CHECK_DURATION } from '../src/systems/EventSystem.ts'

test('both inputs share picking and emergency dodge requires release', () => {
  const input = new PlayerController()
  input.setSpace(true)
  input.setMouse(true)
  input.setSpace(false)
  assert.equal(input.picking, true)
  input.dodge()
  assert.equal(input.picking, false)
  input.setSpace(true)
  assert.equal(input.picking, false)
  input.setMouse(false)
  input.setSpace(false)
  input.setSpace(true)
  assert.equal(input.picking, true)
})
test('only picking time accumulates as the record', () => {
  const timer = new PickingTimeSystem()
  timer.update(2, true)
  timer.update(3, false)
  timer.update(1, true)
  assert.deepEqual(timer.stats, { picking: 3, elapsed: 6 })
  assert.deepEqual(mergeBest({ picking: 4 }, timer.stats), { picking: 4 })
  assert.equal(formatTime(65.29), '01:05.2')
})
test('any passenger or mirror gaze catches picking immediately', () => {
  assert.equal(caughtPicking(true, true, false), true)
  assert.equal(caughtPicking(true, false, true), true)
  assert.equal(caughtPicking(false, true, true), false)
  assert.equal(caughtPicking(true, false, false), false)
})
test('mirror checks recur and become more frequent with picking', () => {
  const mirror = new MirrorCheckSystem()
  mirror.update(20)
  assert.equal(mirror.active, true)
  mirror.update(MIRROR_CHECK_DURATION + 0.1)
  assert.equal(mirror.active, false)
  const faster = new MirrorCheckSystem()
  faster.update(10, 1000)
  assert.equal(faster.active, true)
})
test('driver can catch only during the fully raised mirror hold', () => {
  assert.deepEqual(mirrorPose(0), { lift: 0, ready: false })
  assert.ok(mirrorPose(0.7).lift > 0 && mirrorPose(0.7).lift < 1)
  assert.equal(mirrorPose(0.7).ready, false)
  assert.deepEqual(mirrorPose(1.5), { lift: 1, ready: true })
  assert.deepEqual(mirrorPose(3.5), { lift: 1, ready: true })
  assert.equal(mirrorPose(4).ready, false)
  assert.equal(mirrorPose(MIRROR_CHECK_DURATION).lift, 0)
})
test('difficulty stages cap and events expire', () => {
  assert.equal(difficulty(59).stage, 0)
  assert.equal(difficulty(60).stage, 1)
  assert.equal(difficulty(900).capacity, 15)
  const events = new EventSystem()
  events.update(14, 28)
  assert.equal(events.current?.id, 'selfie')
  events.update(8, 28)
  assert.equal(events.current, null)
})

test('boarding fills every seat before assigning standing places', async () => {
  const { allocatePlace, seatPlaces, standingPlaces } = await import('../src/passengers/Seating.ts')
  const occupied = new Set()
  for (const place of seatPlaces) {
    const next = allocatePlace(occupied)
    assert.equal(next.pose, 'seated')
    occupied.add(next.id)
  }
  for (const place of standingPlaces) {
    const next = allocatePlace(occupied)
    assert.equal(next.pose, 'standing')
    occupied.add(next.id)
  }
  assert.equal(allocatePlace(occupied), undefined)
})

test('gaze timing grows with accumulated picking time', async () => {
  const { createAttention, gazeDelay, glanceChance, pickingPressure } = await import('../src/passengers/GazeTiming.ts')
  const quiet = createAttention(() => 0), alert = createAttention(() => 0.99)
  assert.notEqual(gazeDelay(quiet, true, 0, () => 0.5), gazeDelay(alert, true, 0, () => 0.5))
  assert.ok(gazeDelay(quiet, false, 0, () => 0.5) > gazeDelay(quiet, false, 90, () => 0.5))
  assert.ok(glanceChance(quiet, 90) > glanceChance(quiet, 0))
  assert.equal(pickingPressure(0), 0)
  assert.ok(pickingPressure(10000) <= 1)
})

test('picking begins only when the fingertip reaches the nose', async () => {
  const { PickingMotion } = await import('../src/player/PickingMotion.ts')
  const motion = new PickingMotion()
  motion.update(0.05, true, false)
  assert.equal(motion.contact, false)
  for (let i = 0; i < 30; i++) motion.update(0.05, true, false)
  assert.equal(motion.contact, true)
  motion.update(0.05, false, true)
  assert.equal(motion.contact, false)
  const tap = new PickingMotion()
  tap.update(0.05, true, false)
  for (let i = 0; i < 20; i++) tap.update(0.05, false, false)
  assert.equal(tap.contact, false)
})

test('initial passengers vary in count, location and appearance', async () => {
  const { initialPopulation, makePassenger } = await import('../src/passengers/Population.ts')
  const populations = Array.from({ length: 50 }, (_, index) => {
    let seed = (index + 1) * 7919
    return initialPopulation(() => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    })
  })
  assert.ok(new Set(populations.map(p => p.length)).size > 1)
  assert.ok(new Set(populations.map(p => p.map(r => r.place.id).join(','))).size > 1)
  for (const population of populations) {
    assert.ok(population.length >= 3 && population.length <= 7)
    assert.equal(new Set(population.map(r => r.place.id)).size, population.length)
    assert.equal(new Set(population.map(r => r.spec.appearanceId)).size, population.length)
  }
  const place = populations[0][0].place
  let values = [0, 0]
  const first = makePassenger(place, new Set(), () => values.shift())
  values = [0, 0.99]
  const second = makePassenger(place, new Set(), () => values.shift())
  assert.equal(first.appearanceId, second.appearanceId)
  assert.notEqual(first.persona, second.persona)
})

test('gaze detection requires the actual direction to reach the target', async () => {
  const { gazeHits } = await import('../src/passengers/GazeGeometry.ts')
  const forward = { x: 0, y: 0, z: 1 }
  assert.equal(gazeHits(forward, { x: 0, y: 0, z: 5 }), true)
  assert.equal(gazeHits(forward, { x: 2, y: 0, z: 5 }), false)
  assert.equal(gazeHits(forward, { x: 0, y: 0, z: -5 }), false)
  assert.equal(gazeHits(forward, { x: 0, y: 0, z: 0 }), false)
})

test('driver detects only a gaze reflected toward the player', async () => {
  const { reflectedGazeHits } = await import('../src/passengers/GazeGeometry.ts')
  const incident = { x: 0, y: 0, z: -1 }
  const normal = { x: 0, y: 0, z: 1 }
  const player = { x: 0, y: 0, z: 1 }
  assert.equal(reflectedGazeHits(incident, incident, normal, player), true)
  assert.equal(reflectedGazeHits(player, incident, normal, player), false)
  assert.equal(reflectedGazeHits(incident, incident, normal, incident), false)
})

test('foreground remains above the controls across viewport sizes', async () => {
  const { foregroundLayout } = await import('../src/player/ForegroundLayout.ts')
  for (const [width, height, footer] of [[1920, 1080, 54], [1280, 720, 54], [390, 844, 54], [800, 500, 44]]) {
    const layout = foregroundLayout(width / height, height, footer)
    assert.ok(layout.top > -1 + 2 * footer / height)
    const projectedTop = (-0.338 * layout.scale + layout.offsetY) / (0.72 * Math.tan(66 * Math.PI / 360))
    assert.ok(Math.abs(projectedTop - layout.top) < 0.00001)
    assert.ok(layout.scale > 0)
  }
})

test('a passenger must lean clear of a pole before seeing the player', async () => {
  const { poleBlocksSight } = await import('../src/scene/BusPoles.ts')
  const player = { x: 0, y: 1.63, z: 2 }
  assert.equal(poleBlocksSight({ x: 1.84, y: 1.5, z: -6 }, player), true)
  assert.equal(poleBlocksSight({ x: 1.3, y: 1.5, z: -6 }, player), false)
  assert.equal(poleBlocksSight({ x: 1.84, y: 3, z: -6 }, { x: 0, y: 3, z: 2 }), false)
})

test('falls start and recover within the animation window', async () => {
  const { fallAngle, FALL_DURATION } = await import('../src/passengers/PassengerFall.ts')
  assert.equal(fallAngle(0), 0)
  assert.ok(fallAngle(0.2) > 0 && fallAngle(0.2) < 1.5)
  assert.equal(fallAngle(0.6), 1.5)
  assert.equal(fallAngle(FALL_DURATION), 0)
})

test('the replacement driver takes over once after a long run', () => {
  const events = new EventSystem()
  events.update(0.01, 28, 359)
  assert.equal(events.hijacked, false)
  events.update(0.01, 28, 360)
  assert.equal(events.current?.id, 'hijack')
  events.update(10, 28, 370)
  assert.equal(events.hijacked, true)
  assert.equal(events.current, null)
})

test('city lookup finds nearby cities and handles distant coordinates', async () => {
  const { nearestCity } = await import('../src/leaderboard/CityLocator.ts')
  const cities = [['서울', 'KR', 37.56, 126.98], ['부산', 'KR', 35.18, 129.08]]
  assert.equal(nearestCity(cities, 37.57, 126.99)?.name, '서울')
  assert.equal(nearestCity(cities, 0, 0), undefined)
})

test('rank titles and scores follow picking duration', async () => {
  const { rankTitle, sortScores, cleanText } = await import('../src/leaderboard/Leaderboard.ts')
  assert.equal(rankTitle(0), '신입 닌자')
  assert.equal(rankTitle(120), '전설의 닌자')
  assert.equal(cleanText('  닌자  ', 16), '닌자')
  assert.deepEqual(sortScores([{ id: 'a', picking: 2 }, { id: 'b', picking: 5 }]).map(s => s.id), ['b', 'a'])
})

test('sleep ends naturally or on waking and standing passengers stay awake', async () => {
  const { SleepCycle } = await import('../src/passengers/SleepCycle.ts')
  const sleep = new SleepCycle(() => 0)
  sleep.sleepFor(2)
  assert.equal(sleep.update(1, true, false), true)
  assert.equal(sleep.update(1, true, false), false)
  sleep.sleepFor(10)
  assert.equal(sleep.update(0, true, true), false)
  sleep.sleepFor(10)
  assert.equal(sleep.update(0, false, false), false)
  assert.equal(sleep.update(1000, false, false), false)
})

test('all saved scores remain available beyond 100 entries', async () => {
  const { submitScore, getRanking } = await import('../src/leaderboard/Leaderboard.ts')
  const original = globalThis.localStorage
  const storage = new Map()
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  }
  try {
    for (let i = 0; i < 125; i++)
      await submitScore({ id: String(i), name: 'N' + i, city: '서울', picking: i })
    const ranking = await getRanking()
    assert.equal(ranking.entries.length, 125)
    assert.equal(ranking.entries[0].picking, 124)
    assert.equal((await getRanking('서울')).entries.length, 125)
  } finally {
    if (original === undefined) delete globalThis.localStorage
    else globalThis.localStorage = original
  }
})

test('flick power increases travel distance and follows gravity', async () => {
  const { flickSpeed, flickPoint } = await import('../src/player/FlickPhysics.ts')
  const origin = { x: 0, y: 1.5, z: 4 }
  const direction = { x: 0, y: 0, z: -1 }
  const weak = flickPoint(origin, direction, 0.1, 0.5)
  const strong = flickPoint(origin, direction, 1, 0.5)
  assert.ok(strong.z < weak.z)
  assert.equal(strong.y, weak.y)
  assert.ok(strong.y < origin.y)
  assert.equal(flickSpeed(-1), flickSpeed(0))
  assert.equal(flickSpeed(2), flickSpeed(1))
})

test('only sufficiently large boogers can stun', async () => {
  const { canStunAtSize, FLICK_LEVEL } = await import('../src/player/BoogerSystem.ts')
  assert.equal(canStunAtSize(0), false)
  assert.equal(canStunAtSize(FLICK_LEVEL - 0.001), false)
  assert.equal(canStunAtSize(FLICK_LEVEL), true)
  assert.equal(canStunAtSize(1), true)
})

test('small face hits cause a brief flinch followed by a one-to-two-second glare', async () => {
  const { FaceReaction, STARTLE_DURATION, isFacePoint } = await import('../src/passengers/FaceReaction.ts')
  assert.equal(isFacePoint({ x: 0, y: 0, z: 0.17 }), true)
  assert.equal(isFacePoint({ x: 0, y: 0, z: -0.17 }), false)
  assert.equal(isFacePoint({ x: 0, y: 0.2, z: 0.17 }), false)
  for (const [random, duration] of [[0, 1], [1, 2]]) {
    const reaction = new FaceReaction()
    reaction.start(random)
    assert.equal(reaction.flinch, 1)
    reaction.update(STARTLE_DURATION)
    assert.equal(reaction.flinch, 0)
    reaction.update(duration - 0.01)
    assert.equal(reaction.active, true)
    reaction.update(0.02)
    assert.equal(reaction.active, false)
  }
})
