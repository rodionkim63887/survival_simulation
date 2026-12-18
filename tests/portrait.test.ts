import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../src/sim/world.ts'
import { drawPortrait, expression } from '../src/view/portrait.ts'
import type { Agent } from '../src/sim/model.ts'

test('portrait shows current actions and prioritizes immediate reactions over fatigue', () => {
  const a = createWorld().agents[0]
  assert.equal(expression(a), 'Alert')
  a.plan.action = 'Share resources'
  assert.equal(expression(a), 'Friendly')
  a.energy = 0.1
  assert.equal(expression(a), 'Exhausted')
  a.food = 0.1
  assert.equal(expression(a), 'Hungry')
  a.water = 0.05
  assert.equal(expression(a), 'Thirsty')
  a.health = 0.3
  assert.equal(expression(a), 'Hurt')
  a.fear = 0.8
  assert.equal(expression(a), 'Frightened')
  a.plan.action = 'Defend'
  assert.equal(expression(a), 'Fighting')
  a.plan.action = 'Consume'
  a.plan.item = 'food'
  assert.equal(expression(a), 'Eating')
  a.plan.item = 'water'
  assert.equal(expression(a), 'Drinking')
  a.plan.action = 'Rest'
  assert.equal(expression(a), 'Resting')
})

function frame(a: Agent, tick: number, still = false) {
  const commands: unknown[] = []
  const context = {
    canvas: { title: '', setAttribute() {} },
    fillStyle: '',
    save() {},
    restore() {},
    translate(x: number, y: number) {
      commands.push([x, y])
    },
    fillRect(...args: number[]) {
      commands.push([this.fillStyle, ...args])
    },
  }
  drawPortrait(context as unknown as CanvasRenderingContext2D, a, tick, still)
  return commands
}

test('animation follows simulation ticks, respects reduced motion and leaves the agent untouched', () => {
  const a = createWorld().agents[0]
  a.plan.action = 'Consume'
  a.plan.item = 'water'
  a.lastDecision = 20
  const before = structuredClone(a)
  assert.deepEqual(frame(a, 20), frame(a, 20))
  assert.notDeepEqual(frame(a, 20), frame(a, 22))
  assert.deepEqual(frame(a, 20, true), frame(a, 22, true))
  assert.deepEqual(a, before)
})
