import test from 'node:test'
import assert from 'node:assert/strict'
import { PickingTimeSystem, SuspicionSystem, difficulty, mergeBest, formatTime } from '../src/systems/RunSystems.ts'
import { PlayerController } from '../src/player/PlayerController.ts'
import { EventSystem } from '../src/systems/EventSystem.ts'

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
  input.reset()
  assert.equal(input.picking, false)
})
test('picking, survival, sessions and longest are tracked separately', () => {
  const timer = new PickingTimeSystem()
  timer.update(2, true)
  timer.update(3, false)
  timer.update(1, true)
  assert.deepEqual(timer.stats, { picking: 3, survival: 6, sessions: 2, longest: 2, current: 1 })
  assert.deepEqual(mergeBest({ picking: 4, longest: 1, survival: 5 }, timer.stats), { picking: 4, longest: 2, survival: 6 })
  assert.equal(formatTime(65.29), '01:05.2')
})
test('suspicion rises faster with multiple watchers and falls when safe', () => {
  const one = new SuspicionSystem()
  const two = new SuspicionSystem()
  one.update(1, true, 1)
  two.update(1, true, 2)
  assert.ok(two.value > one.value)
  assert.equal(two.update(10, true, 2), true)
  two.update(10, false, 0)
  assert.equal(two.value, 0)
})
test('difficulty stages cap and events expire', () => {
  assert.equal(difficulty(59).stage, 0)
  assert.equal(difficulty(60).stage, 1)
  assert.equal(difficulty(900).capacity, 10)
  assert.ok(difficulty(300).eventInterval < difficulty(0).eventInterval)
  const events = new EventSystem()
  events.update(14, 28)
  assert.equal(events.current?.id, 'selfie')
  events.update(8, 28)
  assert.equal(events.current, null)
})
