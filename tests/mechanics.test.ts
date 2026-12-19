import test from 'node:test'
import assert from 'node:assert/strict'
import {
  type Agent,
  type Action,
  type World,
  type Config,
  random,
  traits,
  learn,
  dist,
} from '../src/sim/model.ts'
import { createWorld, river, riverWidth, atWater, inSafe } from '../src/sim/world.ts'
import { decide, collect, initialize, step } from '../src/sim/engine.ts'
import { observe, relation, remember, reliability } from '../src/sim/perception.ts'
import { interact, exchange, leave, transfer } from '../src/sim/social.ts'
import { fight } from '../src/sim/combat.ts'
import { sample, groups } from '../src/sim/stats.ts'

function testWorld(options: Partial<Config> = {}) {
  const w = createWorld(options)
  w.rng = random(42)
  return w
}

function run(w: World, n: number) {
  for (let i = 0; i < n; i++) step(w)
}
function plan(a: Agent, action: Action, b?: Agent) {
  a.plan = { action, score: 1, why: 'Test', other: b?.id, item: 'food' }
}
function pair() {
  const w = testWorld({ population: 2, maxPlants: 0 })
  const [a, b] = w.agents
  Object.assign(a, { x: 100, y: 100 })
  Object.assign(b, { x: 125, y: 100 })
  return { w, a, b }
}

test('matching starts draw fresh randomness throughout play and develop different histories', (t) => {
  let draw = random(1)
  const source = t.mock.method(crypto, 'getRandomValues', (values: Uint32Array) => {
    for (let i = 0; i < values.length; i++) values[i] = draw() * 4294967296
    return values
  })
  const a = createWorld()
  const b = createWorld(a.config)
  assert.deepEqual(a.agents, b.agents)
  assert.deepEqual(a.plants, b.plants)
  assert.equal(source.mock.callCount(), 0)
  initialize(a)
  const initialCalls = source.mock.callCount()
  assert.ok(initialCalls > 0)
  run(a, 200)
  assert.ok(source.mock.callCount() > initialCalls)
  draw = random(2)
  run(initialize(b), 200)
  assert.notDeepEqual(a.events, b.events)
})

test('observer sampling and batching have no effect under controlled randomness', () => {
  const a = initialize(testWorld()),
    b = initialize(testWorld())
  run(a, 500)
  for (let i = 0; i < 50; i++) {
    run(b, 10)
    sample(b)
  }
  const { rng: ra, ...first } = a,
    { rng: rb, ...second } = b
  assert.deepEqual(first, second)
  assert.equal(ra(), rb())
  assert.notDeepEqual(testWorld({ seed: 22 }).plants, testWorld().plants)
})
test('perception ignores out-of-range plants and people, then remembers a lost sighting', () => {
  const { w, a, b } = pair()
  b.x = 700
  w.plants.push({ x: 800, y: 210 })
  decide(w, a)
  assert.equal(a.relations.size, 0)
  assert.ok(!a.memory.some((m) => m.kind === 'food'))
  assert.ok(a.choices.every((c) => !c.other))
  a.x = 750
  a.y = 180
  observe(w, a)
  assert.equal(a.relations.size, 1)
  const food = a.memory.find((m) => m.kind === 'food')!
  assert.ok(food)
  a.x = 100
  w.plants = []
  w.tick += 40
  observe(w, a)
  assert.ok(a.memory.includes(food))
  assert.ok(reliability(food, w.tick) < 1)
  a.x = 760
  observe(w, a)
  assert.ok(!a.memory.includes(food))
})
test('trusted information carries more weight and secondhand reports decay', () => {
  const { w, a, b } = pair()
  remember(a, { kind: 'danger', x: 30, y: 80, tick: 0, confidence: 1 })
  const l = relation(b, a, 0)
  l.trust = 0
  exchange(w, a, b)
  const weak = b.memory[0].confidence
  l.trust = 1
  l.familiarity = 1
  exchange(w, a, b)
  assert.ok(b.memory[0].confidence > weak)
  assert.equal(b.memory[0].source, a.id)
  w.tick = 6000
  observe(w, b)
  assert.ok(!b.memory.some((m) => m.kind === 'danger'))
})
test('plants are exclusive, regenerate at the configured rate, and obey the cap', () => {
  const w = testWorld({ population: 1, maxPlants: 1, regrowth: 1 })
  const a = w.agents[0]
  Object.assign(a, w.plants[0])
  a.bag.food = 0
  assert.ok(collect(w, a, 'food'))
  assert.ok(!collect(w, a, 'food'))
  a.x = 12
  a.y = 20
  run(w, 9)
  assert.equal(w.plants.length, 0)
  run(w, 1)
  assert.equal(w.plants.length, 1)
  run(w, 10)
  assert.equal(w.plants.length, 1)
})
test('unlimited river water still requires access and space', () => {
  const { w, a } = pair()
  a.bag.water = 0
  assert.ok(!collect(w, a, 'water'))
  a.x = river(w, a.y)
  assert.ok(!collect(w, a, 'water'))
  a.x += riverWidth(w, a.y) + 3
  for (let i = 0; i < w.config.capacity; i++) assert.ok(collect(w, a, 'water'))
  assert.ok(!collect(w, a, 'water'))
})
test('a remembered bank just outside reach does not cause a repeated arrival loop', () => {
  const w = testWorld({ population: 1 })
  const a = w.agents[0]
  a.y = 440
  a.x = river(w, a.y) + riverWidth(w, a.y) + 10.5
  a.bag.water = 0
  a.water = 0.04
  assert.ok(!atWater(w, a))
  initialize(w)
  assert.equal(a.plan.action, 'Search for water')
  assert.ok(dist(a, a.plan.target!) < 8)
  run(w, 7)
  assert.ok(a.bag.water > 0 || a.water > 0.1)
})
test('the safe zone stops robbery, confiscates only the aggressor’s goods and spares defenders', () => {
  const { w, a, b } = pair()
  Object.assign(a, w.safe)
  Object.assign(b, w.safe)
  b.x += 20
  a.bag = { water: 3, food: 1 }
  plan(a, 'Rob', b)
  const before = structuredClone(b)
  fight(w, a, b)
  assert.deepEqual(b, before)
  assert.deepEqual(a.bag, { food: 0, water: 0 })
  assert.ok(!inSafe(w, a) && a.taboo > 0 && a.discomfort > 0)
  assert.equal(w.counts.violations, 1)
  plan(b, 'Defend', a)
  b.attackedBy = a.id
  b.alarmUntil = 10
  fight(w, b, a)
  assert.equal(w.counts.violations, 1)
  assert.deepEqual(b.bag, before.bag)
})
test('robbery costs energy and health, awards experience, and interrupts the victim', () => {
  const { w, a, b } = pair()
  w.config.combatNoise = 0
  Object.assign(a, { strength: 1, energy: 1, experience: 0.5 })
  a.bag.food = 0
  Object.assign(b, { strength: 0, experience: 0, energy: 0.3 })
  b.bag.food = 2
  plan(a, 'Rob', b)
  fight(w, a, b)
  assert.ok(a.health < 1 && a.energy < 1 && b.health < 1 && a.experience > 0.5)
  assert.equal(b.attackedBy, a.id)
  assert.ok(b.fear > 0 && b.relations.get(a.id)!.fear > 0)
  assert.equal(a.bag.food, 1)
  assert.equal(b.bag.food, 1)
  assert.equal(w.counts.attacks, 1)
  assert.ok(w.events.some((e) => e.category === 'Theft'))
})
test('a nonlethal encounter can be reversed by a nearby willing partner', () => {
  const w = testWorld({ population: 3, combatNoise: 0 })
  const [a, b, c] = w.agents
  for (const p of [a, b, c]) Object.assign(p, { x: 100, y: 100, strength: 1, experience: 0, energy: 1 })
  b.strength = 0.8
  plan(a, 'Attack', b)
  c.partners.add(b.id)
  b.partners.add(c.id)
  relation(b, c, 0)
  relation(c, b, 0)
  w.rng = () => 0
  fight(w, a, b)
  assert.ok(b.experience > 0 && c.energy < 1)
  assert.ok(b.relations.get(c.id)!.helped > 0)
})
test('cooperation requires acceptance, raises directional trust and can end', () => {
  const { w, a, b } = pair()
  plan(a, 'Cooperate', b)
  w.rng = () => 0.999
  interact(w, a, b)
  assert.equal(groups(w).length, 0)
  assert.equal(a.relations.get(b.id)?.refused, 1)
  w.rng = () => 0
  interact(w, a, b)
  assert.deepEqual(groups(w), [[a.id, b.id]])
  assert.notEqual(a.relations.get(b.id)?.trust, b.relations.get(a.id)?.trust)
  assert.equal(w.counts.cooperation, 1)
  leave(w, b, a)
  assert.equal(a.partners.size + b.partners.size, 0)
})
test('sharing conserves inventory and respects capacity', () => {
  const { w, a, b } = pair()
  a.bag.food = 2
  b.bag.food = w.config.capacity - 1
  assert.ok(transfer(w, a, b, 'food'))
  assert.ok(!transfer(w, a, b, 'food'))
  assert.equal(b.bag.food, w.config.capacity)
  assert.equal(a.bag.food, 1)
})
test('trait changes are bounded and can be disabled', () => {
  const { w, a } = pair()
  const old = a.traits.aggression
  w.rng = () => 0.9
  learn(w, a, 'aggression', 1)
  assert.ok(a.traits.aggression > old && a.traits.aggression - old <= 0.025)
  w.config.learning = 0
  const copy = { ...a.traits }
  for (const t of traits) learn(w, a, t, -1)
  assert.deepEqual(a.traits, copy)
})
test('death removes agents and connections permanently and records its cause', () => {
  const { w, a, b } = pair()
  relation(a, b, 0)
  relation(b, a, 0)
  a.partners.add(b.id)
  b.partners.add(a.id)
  a.health = 0.0001
  a.water = 0
  step(w)
  assert.equal(w.agents.length, 1)
  assert.equal(b.partners.size, 0)
  assert.equal(w.counts.Dehydration, 1)
  b.health = 0.0001
  b.food = 0
  run(w, 100)
  assert.equal(w.counts.Starvation, 1)
  assert.equal(w.agents.length, 0)
  assert.equal(sample(w).stats.Dead, 2)
})
test('long run stays bounded, with reciprocal ties, no invalid scores or resurrected IDs', () => {
  const w = initialize(testWorld())
  let ids = new Set(w.agents.map((a) => a.id))
  for (let i = 0; i < 160; i++) {
    run(w, 25)
    for (const a of w.agents) {
      assert.ok(ids.has(a.id))
      assert.ok(a.x >= 0 && a.x <= w.width && a.y >= 0 && a.y <= w.height)
      for (const n of [
        a.health,
        a.energy,
        a.food,
        a.water,
        a.fear,
        a.discomfort,
        ...Object.values(a.traits),
      ])
        assert.ok(n >= 0 && n <= 1)
      for (const n of Object.values(a.bag)) assert.ok(n >= 0 && n <= w.config.capacity)
      assert.ok(a.choices.every((p) => Number.isFinite(p.score) && p.score <= a.plan.score))
      for (const id of a.partners) assert.ok(w.agents.find((b) => b.id === id)?.partners.has(a.id))
    }
    ids = new Set(w.agents.map((a) => a.id))
  }
  assert.equal(
    w.config.population - w.agents.length,
    w.counts.Starvation + w.counts.Injury + w.counts.Dehydration,
  )
  assert.ok(w.counts.cooperation > 0 && w.counts.attacks > 0)
})
test('a depleted individual prefers consumption and stays committed until it completes', () => {
  const w = testWorld({ population: 1 })
  const a = w.agents[0]
  Object.assign(a, { food: 0, water: 1, energy: 1 })
  a.bag.food = 1
  initialize(w)
  assert.equal(a.plan.action, 'Consume')
  assert.equal(a.plan.item, 'food')
  run(w, 2)
  assert.equal(a.lastDecision, 0)
  assert.equal(a.bag.food, 1)
  step(w)
  assert.ok(a.food > 0.4)
  assert.equal(a.bag.food, 0)
})
test('rest inside a shelter accelerates health and energy recovery', () => {
  const w = testWorld({ population: 2 })
  const [a, b] = w.agents
  Object.assign(a, w.shelters[0])
  Object.assign(b, { x: 100, y: 100 })
  for (const p of w.agents) {
    p.health = p.energy = 0.3
    plan(p, 'Rest')
    p.until = 50
  }
  run(w, 10)
  assert.ok(a.health > b.health && a.energy > b.energy && b.health > 0.3)
})
test('injury deaths are recorded and inventories reconcile across histogram bins', () => {
  const { w, a, b } = pair()
  w.config.combatNoise = 0
  Object.assign(a, { strength: 1, experience: 1, energy: 1 })
  Object.assign(b, { health: 0.01, strength: 0 })
  plan(a, 'Attack', b)
  fight(w, a, b)
  step(w)
  assert.equal(w.counts.Injury, 1)
  const { distribution } = sample(w)
  for (const item of ['food', 'water'] as const) {
    assert.equal(
      distribution[item].reduce((s, n) => s + n, 0),
      1,
    )
    assert.equal(distribution[item][a.bag[item]], 1)
  }
})

function separatedPartners() {
  const { w, a, b } = pair()
  b.x = 240
  for (const [self, other] of [
    [a, b],
    [b, a],
  ]) {
    self.radius = 180
    self.food = self.water = self.energy = 1
    self.traits.loyalty = self.traits.sociability = 0.9
    self.traits.aggression = 0
    self.socialAfter = 1000
    self.partners.add(other.id)
    const l = relation(self, other, 0)
    l.trust = 0.9
    l.affinity = 0.8
  }
  return { w, a, b }
}
test('comfortable partners regroup without merging or triggering a new social interaction', () => {
  const { w, a, b } = separatedPartners()
  initialize(w)
  assert.equal(a.plan.action, 'Regroup')
  assert.equal(b.plan.action, 'Regroup')
  run(w, 12)
  assert.ok(dist(a, b) < 90 && dist(a, b) > 25)
  assert.equal(w.counts.cooperation, 0)
})
test('regrouping only tracks visible positions, and old sightings expire', () => {
  const { w, a, b } = separatedPartners()
  b.x = 700
  w.tick = 12
  decide(w, a)
  assert.equal(a.plan.action, 'Regroup')
  assert.deepEqual(a.plan.target, { x: 240, y: 100 })
  b.y = 600
  step(w)
  assert.deepEqual(a.plan.target, { x: 240, y: 100 })
  w.tick = 900
  decide(w, a)
  assert.ok(!a.choices.some((c) => c.action === 'Regroup'))
})
test('hunger, thirst, exhaustion and fear take priority over a loyal partner', () => {
  for (const need of ['food', 'water', 'energy', 'fear'] as const) {
    const { w, a, b } = separatedPartners()
    if (need === 'fear') {
      a.fear = 1
      b.plan = { action: 'Attack', other: a.id, score: 1, why: 'Test' }
    } else a[need] = 0.03
    a.bag.food = a.bag.water = 1
    decide(w, a)
    assert.equal(a.plan.action, need === 'energy' ? 'Rest' : need === 'fear' ? 'Flee' : 'Consume')
  }
})
test('new urgent needs and broken partnerships interrupt an ongoing regroup', () => {
  for (const reason of ['need', 'end']) {
    const { w, a, b } = separatedPartners()
    initialize(w)
    assert.equal(a.plan.action, 'Regroup')
    if (reason === 'need') {
      a.water = 0.03
      a.bag.water = 1
    } else leave(w, b, a)
    run(w, 2)
    assert.notEqual(a.plan.action, 'Regroup')
    if (reason === 'need') assert.equal(a.plan.action, 'Consume')
  }
})

test('well-fed individuals gather nearby plants until all food slots are full', () => {
  const w = testWorld({ population: 1, capacity: 4, regrowth: 0 })
  const a = w.agents[0]
  Object.assign(a, { x: 100, y: 100, food: 1, water: 1, energy: 1, bag: { food: 0, water: 4 } })
  w.plants = [120, 150, 180, 210, 240].map((x) => ({ x, y: 100 }))
  initialize(w)
  assert.equal(a.plan.action, 'Search for food')
  run(w, 85)
  assert.equal(a.bag.food, 4)
  assert.equal(w.plants.length, 1)
  assert.ok(a.food > 0.9)
})
test('a hydrated individual refills at the river before leaving', () => {
  const w = testWorld({ population: 1, capacity: 5, maxPlants: 0 })
  const a = w.agents[0]
  Object.assign(a, {
    x: river(w, 400) - riverWidth(w, 400) - 4,
    y: 400,
    food: 1,
    water: 1,
    energy: 1,
    bag: { food: 5, water: 1 },
  })
  initialize(w)
  assert.equal(a.plan.action, 'Collect')
  assert.equal(a.plan.item, 'water')
  run(w, 16)
  assert.equal(a.bag.water, 5)
})
test('a longer or more costly trip increases urgency, while stored servings buy time', () => {
  const w = testWorld({ population: 1, maxPlants: 0 })
  const a = w.agents[0]
  Object.assign(a, { x: 300, y: 200, water: 0.76, food: 1, energy: 1, bag: { food: 3, water: 0 } })
  const score = () => {
    decide(w, a)
    return a.choices.find((p) => p.action === 'Search for water')!.score
  }
  const normal = score()
  assert.equal(a.plan.action, 'Search for water')
  w.config.thirst *= 2
  const faster = score()
  assert.ok(faster > normal)
  a.bag.water = 1
  assert.ok(score() < faster)
})
test('an immediate survival need beats filling the last available slot', () => {
  const w = testWorld({ population: 1, maxPlants: 0 })
  const a = w.agents[0]
  Object.assign(a, {
    x: river(w, 400) - riverWidth(w, 400) - 4,
    y: 400,
    food: 0.04,
    water: 1,
    bag: { food: 1, water: 2 },
  })
  initialize(w)
  assert.equal(a.plan.action, 'Consume')
  assert.equal(a.plan.item, 'food')
})
