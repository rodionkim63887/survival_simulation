import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../src/sim/world.ts'
import { scarcity, pos, random } from '../src/sim/model.ts'
import { decide, step } from '../src/sim/engine.ts'
import { observe, relation } from '../src/sim/perception.ts'
import { foodProspect, richness } from '../src/sim/foraging.ts'
import { exchange } from '../src/sim/social.ts'

function setup() {
  const w = createWorld({ population: 2, ...scarcity })
  w.rng = random(42)
  w.plants = []
  const [a, b] = w.agents
  for (const p of [a, b]) {
    Object.assign(p, {
      x: 100,
      y: 100,
      radius: 150,
      water: 1,
      energy: 1,
      food: 1,
      bag: { food: 0, water: 2 },
    })
    Object.assign(p.traits, { loyalty: 1, generosity: 1, sociability: 1, aggression: 0 })
  }
  b.x = 130
  return { w, a, b }
}

test('productive areas survive harvest, recover gradually, and lose value on failed returns', () => {
  const { w, a, b } = setup()
  b.x = 1100
  w.plants = [100, 140, 180, 220].map((x) => ({ x, y: 100 }))
  observe(w, a)
  const area = a.foodAreas[0]
  assert.ok(area.richness > 0.7)
  const initial = area.richness
  for (let i = 0; i < 15; i++) observe(w, a)
  assert.equal(area.richness, initial)
  w.plants = []
  observe(w, a)
  assert.equal(foodProspect(area, w.tick), 0)
  assert.ok(!a.memory.some((m) => m.kind === 'food'))
  a.x = 800
  a.food = 0.25
  w.tick = 600
  decide(w, a)
  assert.equal(a.plan.action, 'Search for food')
  assert.deepEqual(a.plan.target, pos(area))
  const value = richness(area, w.tick)
  a.x = 100
  observe(w, a)
  assert.ok(richness(area, w.tick) < value)
  assert.equal(foodProspect(area, w.tick), 0)
  w.tick += 30000
  observe(w, a)
  assert.equal(a.foodAreas.length, 0)
})

test('partners can learn about depleted areas through trust-weighted reports without seeing remote plants', () => {
  const { w, a, b } = setup()
  w.plants = [
    { x: 105, y: 90 },
    { x: 165, y: 90 },
  ]
  observe(w, a)
  w.plants = []
  observe(w, a)
  b.food = 0.1
  const l = relation(b, a, 0)
  l.trust = 0.2
  assert.match(exchange(w, a, b), /food area/)
  const weak = b.foodAreas[0].richness
  b.foodAreas = []
  l.trust = 1
  exchange(w, a, b)
  assert.ok(b.foodAreas[0].richness > weak)
  assert.equal(b.foodAreas[0].source, a.id)
  assert.equal(b.memory.length, 0)
  assert.equal(foodProspect(b.foodAreas[0], w.tick), 0)
})

test('blind food scouting does not inherit a river trip or reveal distant plants', () => {
  const { w, a, b } = setup()
  b.x = 700
  a.food = 0.12
  const bank = { x: 1000, y: 100 }
  a.moving = true
  a.plan = { action: 'Search for water', item: 'water', target: bank, score: 1, why: 'Test' }
  w.plants = [{ x: 1200, y: 450 }]
  decide(w, a)
  assert.ok(a.plan.scouting)
  assert.equal(a.foodAreas.length, 0)
  assert.notDeepEqual(a.plan.target, bank)
  assert.notDeepEqual(a.plan.target, w.plants[0])
})

test('a hungry, bold individual will risk a food robbery, but eating a carried meal wins', () => {
  const { w, a, b } = setup()
  a.strength = 1
  b.strength = 0
  b.bag.food = 2
  b.bag.water = 0
  a.traits.aggression = 1
  a.traits.carefulness = 0
  decide(w, a)
  const fed = a.choices.find((p) => p.action === 'Rob')!.score
  a.food = 0.06
  decide(w, a)
  assert.equal(a.plan.action, 'Rob')
  assert.equal(a.plan.item, 'food')
  assert.ok(a.plan.score > fed + 1)
  a.bag.food = 1
  decide(w, a)
  assert.equal(a.plan.action, 'Consume')
})

test('a partner finds food, picks it up, then brings it to a hungry friend', () => {
  const { w, a, b } = setup()
  a.partners.add(b.id)
  b.partners.add(a.id)
  b.food = 0.15
  b.energy = 0.4
  b.next = 1000
  b.plan = { action: 'Rest', score: 1, why: 'Test' }
  w.plants = [{ x: 195, y: 100 }]
  w.config.regrowth = 0
  a.socialAfter = 500
  decide(w, a)
  assert.equal(a.plan.action, 'Forage together')
  assert.equal(a.plan.other, b.id)
  assert.deepEqual(a.plan.target, w.plants[0])
  for (let i = 0; i < 80 && !b.bag.food; i++) step(w)
  assert.equal(b.bag.food, 1)
  assert.equal(a.bag.food, 0)
  assert.equal(w.plants.length, 0)
  assert.ok(w.events.some((e) => e.text.includes('food search')))
  assert.ok(w.events.some((e) => e.text.includes('gave food to')))
})

test('personal needs outweigh helping, and hidden hunger cannot trigger assistance', () => {
  const { w, a, b } = setup()
  a.partners.add(b.id)
  b.partners.add(a.id)
  a.food = b.food = 0.05
  a.bag.food = 1
  decide(w, a)
  assert.equal(a.plan.action, 'Consume')
  b.x = 900
  a.food = 1
  a.bag.food = 0
  decide(w, a)
  assert.ok(!a.choices.some((p) => p.action === 'Forage together' || p.action === 'Share resources'))
})

test('a hungry partner meets an offer and only one serving changes hands in either turn order', () => {
  for (const tick of [0, 1]) {
    const { w, a, b } = setup()
    a.partners.add(b.id)
    b.partners.add(a.id)
    w.tick = tick
    b.food = 0.18
    a.bag.food = 2
    b.socialAfter = 500
    decide(w, a)
    decide(w, b)
    assert.equal(a.plan.action, 'Share resources')
    assert.equal(b.plan.action, 'Request resources')
    step(w)
    assert.equal(a.bag.food, 1)
    assert.equal(b.bag.food, 1)
    assert.equal(w.counts.cooperation, 1)
    assert.equal(w.events.filter((e) => e.category === 'Sharing').length, 1)
    assert.ok(!w.events.some((e) => e.text.includes('declined')))
  }
})

test('an urgent river trip can interrupt a speculative food search', () => {
  const { w, a, b } = setup()
  b.x = 900
  a.food = 0
  a.water = 0.09
  a.bag.water = 0
  a.moving = true
  a.plan = {
    action: 'Search for food',
    score: 1,
    why: 'Test',
    item: 'food',
    target: { x: 50, y: 700 },
    scouting: true,
  }
  decide(w, a)
  assert.equal(a.plan.action, 'Search for water')
})
