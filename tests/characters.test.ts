import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { direction, Motion, modelFor, poseFor, weapons } from '../src/view/characters/motion.ts'
import { createWorld } from '../src/sim/world.ts'
import { pos, record } from '../src/sim/model.ts'

test('reference models retain their own names and weapons across IDs', () => {
  assert.equal(modelFor({ id: 2, sex: 'Female', name: 'Yumi' }), 'Yumi')
  assert.equal(modelFor({ id: 1, sex: 'Female', name: 'Saori' }), 'Saori')
  assert.equal(modelFor({ id: 1, sex: 'Male', name: 'Koji' }), 'Tatsuya')
  assert.equal(modelFor({ id: 1, sex: 'Male', name: 'Tatsuya' }), 'Tatsuya')
  assert.equal(modelFor({ id: 1, sex: 'Male', name: 'Ryota' }), 'Ryota')
  assert.equal(modelFor({ id: 2, sex: 'Male', name: 'Tatsuya' }), 'Tatsuya')
  assert.equal(modelFor({ id: 1, sex: 'Male', name: 'Daisuke' }), 'Daisuke')
  assert.equal(modelFor({ id: 1, sex: 'Female', name: 'Maki' }), 'Maki')
  assert.equal(modelFor({ id: 1, sex: 'Male', name: 'Kazuki' }), 'Kazuki')
  assert.equal(modelFor({ id: 1, sex: 'Female', name: 'Akane' }), 'Akane')
  assert.equal(weapons.Akane, 'Twin daggers')
  assert.equal(weapons.Kazuki, 'Quarterstaff')
  assert.equal(weapons.Maki, 'Dagger')
  assert.equal(weapons.Daisuke, 'Spear')
  assert.equal(weapons.Ryota, 'Wooden club')
  assert.equal(weapons.Tatsuya, 'Heavy broadsword')
  assert.notEqual(weapons.Yumi, weapons.Saori)
  for (const model of ['saori', 'yumi', 'tatsuya', 'ryota', 'daisuke', 'maki', 'kazuki', 'akane'])
    for (const portrait of [false, true]) {
      const file = model + (portrait ? '-face' : '') + '.png'
      const png = readFileSync(new URL('../src/view/characters/assets/' + file, import.meta.url))
      assert.deepEqual(
        [png.readUInt32BE(16), png.readUInt32BE(20)],
        portrait ? [512, 600] : model === 'yumi' || model === 'saori' ? [960, 192] : [2160, 624],
      )
    }
})
test('villagers share the models for their sex even without a namesake in the roster', () => {
  const { roster } = createWorld()
  const designs = ['Tatsuya', 'Ryota', 'Daisuke', 'Kazuki']
  const men = roster.filter((a) => a.sex === 'Male' && !designs.includes(a.name))
  assert.ok(men.length > 1)
  assert.deepEqual(new Set(men.map(modelFor)), new Set(designs))
  for (const a of men) assert.equal(modelFor(a), designs[(a.id - 1) % designs.length])
  const femaleDesigns = ['Yumi', 'Saori', 'Maki', 'Akane']
  const women = roster.filter((a) => a.sex === 'Female' && !femaleDesigns.includes(a.name))
  assert.deepEqual(new Set(women.map(modelFor)), new Set(femaleDesigns))
  for (const a of women) assert.equal(modelFor(a), femaleDesigns[(a.id - 1) % femaleDesigns.length])
})
test('actual travel, including detours, controls all eight facings and stationary agents keep their last heading', () => {
  const vectors = [
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
  ]
  assert.deepEqual(
    vectors.map(([x, y]) => direction(x, y)),
    [0, -1, -2, -3, 4, 3, 2, 1],
  )
  const [a] = createWorld().agents
  const before = new Map([[a, pos(a)]])
  a.plan.target = { x: a.x - 100, y: a.y }
  a.moving = true
  a.y -= 3
  const controller = new Motion()
  controller.update([a], before, 1)
  assert.equal(controller.pose(a, 1).facing, 4)
  a.moving = false
  controller.update([a], before, 2)
  assert.equal(controller.pose(a, 2).facing, 4)
})
test('combat persists for eight ticks without affecting agent decisions or rewarding an interrupted attack', () => {
  const w = createWorld(),
    [a, b] = w.agents
  a.plan.action = 'Attack'
  record(w, 'Violation', 'expelled', a)
  assert.notEqual(poseFor(a, 0, 0).clip, 'attack')
  record(w, 'Combat', 'exchange', a, b)
  a.plan.action = 'Explore'
  const before = structuredClone(a)
  assert.deepEqual(
    [0, 2, 4, 6].map((t) => poseFor(a, t, 2).frame),
    [0, 1, 2, 3],
  )
  assert.equal(poseFor(b, 1, -2).clip, 'guard')
  assert.equal(poseFor(b, 5, -2).clip, 'hit')
  assert.equal(poseFor(a, 8, 2).clip, 'idle')
  assert.deepEqual(a, before)
})
test('walk, run, rest and resource actions have distinct clips and respect reduced motion', () => {
  const [a] = createWorld().agents
  a.moving = true
  assert.equal(new Set(Array.from({ length: 8 }, (_, i) => poseFor(a, i, 0).frame)).size, 4)
  a.plan.action = 'Flee'
  assert.equal(poseFor(a, 1, 1).clip, 'run')
  assert.deepEqual(poseFor(a, 0, 1, true), poseFor(a, 3, 1, true))
  a.moving = false
  a.plan.action = 'Collect'
  a.plan.item = 'water'
  assert.equal(poseFor(a, 2, 0).clip, 'fill')
  a.plan.action = 'Consume'
  assert.equal(poseFor(a, 2, 0).clip, 'drink')
  a.plan.item = 'food'
  assert.equal(poseFor(a, 2, 0).clip, 'eat')
  a.plan.action = 'Rest'
  assert.equal(poseFor(a, 2, 0).clip, 'rest')
})
