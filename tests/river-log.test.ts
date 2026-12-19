import test from 'node:test'
import assert from 'node:assert/strict'
import { record, dist, label, random, tag } from '../src/sim/model.ts'
import {
  createWorld,
  atWater,
  bridges,
  channel,
  crossing,
  river,
  riverBank,
  riverWidth,
  walkable,
  inSafe,
} from '../src/sim/world.ts'
import { decide, initialize, step } from '../src/sim/engine.ts'
import { fight } from '../src/sim/combat.ts'
import { advance, dryTarget, constrain } from '../src/sim/navigation.ts'
import { eventLogText, filterEvents } from '../src/view/log.ts'
import { eventRows } from '../src/view/details.ts'

test('combat results describe the first fighter and color only the outcome in the UI', () => {
  for (const outcome of ['won', 'lost'] as const) {
    const w = createWorld({ population: 2, combatNoise: 0 })
    const [a, b] = w.agents
    Object.assign(a, { x: 100, y: 100, strength: outcome === 'won' ? 1 : 0 })
    Object.assign(b, { x: 125, y: 100, strength: 1 - a.strength })
    a.plan = { action: 'Attack', other: b.id, score: 1, why: 'Test' }
    fight(w, a, b)
    const events = filterEvents(w.events, 'Combat', outcome)
    const prefix = label(w, a.id) + ' attacked ' + label(w, b.id) + ' and '
    assert.equal(events.length, 1)
    assert.equal(events[0].text, prefix + outcome)
    assert.ok(eventRows(events).includes(prefix + `<span class="${outcome}">${outcome}</span>`))
    assert.ok(eventLogText(w, events).endsWith(prefix + outcome + '\n'))
  }
})

test('every individual knows a bank at tick zero without revealing distant food or neighbors', () => {
  const w = initialize(createWorld({ perception: 45 }))
  for (const a of w.agents) {
    const water = a.choices.find((c) => c.action === 'Search for water')
    assert.ok(water?.target)
    assert.ok(walkable(w, water.target) && atWater(w, water.target))
    assert.equal(water.why, 'Known riverbank')
    assert.ok(a.memory.filter((m) => m.kind === 'food').every((m) => dist(m, a) <= a.radius))
    assert.ok([...a.relations.values()].every((l) => dist(l, a) <= a.radius))
  }
  const a = w.agents[0]
  a.x = 20
  a.water = 0.02
  a.bag.water = 0
  a.memory = []
  w.tick = 100000
  decide(w, a)
  const water = a.choices.find((c) => c.action === 'Search for water')!
  assert.deepEqual(water.target, riverBank(w, a))
})
test('traffic from both sides uses each bridge and reaches the opposite shore', () => {
  for (const width of [900, 1500, 3200]) {
    const w = createWorld({ width })
    for (const v of bridges) {
      for (const d of [-1, 1]) {
        let p = { x: w.width * (0.76 + d * 0.19), y: w.height * (v + 0.09) }
        const goal = { x: w.width * (0.76 - d * 0.19), y: w.height * (v - 0.035) }
        let crossed = false
        for (let i = 0; i < 1400 && dist(p, goal) > 2; i++) {
          p = advance(w, p, goal, 2)
          assert.ok(walkable(w, p))
          if (channel(w, p)) {
            crossed = true
            assert.equal(crossing(w, p), v)
          }
        }
        assert.ok(crossed && dist(p, goal) <= 2)
      }
    }
  }
})
test('random routes around river bends stay on land or deck and make progress', () => {
  const r = random(543)
  for (const width of [900, 1500, 3200]) {
    const w = createWorld({ width })
    const point = () => dryTarget(w, { x: r() * width, y: r() * w.height })
    for (let n = 0; n < 200; n++) {
      let p = point()
      const goal = point()
      for (let i = 0; i < 2500 && dist(p, goal) > 2; i++) {
        const q = advance(w, p, goal, 3)
        assert.ok(walkable(w, q) && dist(p, q) < 3.00001)
        p = q
      }
      assert.ok(dist(p, goal) <= 2)
    }
  }
})
test('bank crowding, bridge railings, and sanctuary expulsion respect open water', () => {
  const w = createWorld({ population: 2, width: 900, expulsion: 120 })
  const [a, b] = w.agents
  const y = w.height * 0.5,
    x = river(w, y) - riverWidth(w, y)
  Object.assign(a, { x: x - 0.01, y, until: 20 })
  Object.assign(b, { x: x - 3, y, until: 20 })
  step(w)
  assert.ok(walkable(w, a) && walkable(w, b))
  const deckY = bridges[0] * w.height
  const onDeck = { x: river(w, deckY), y: deckY }
  const pushed = constrain(w, onDeck, { x: onDeck.x, y: deckY + 12 })
  assert.ok(walkable(w, pushed) && channel(w, pushed))
  for (let i = 0; i < 360; i++) {
    Object.assign(a, { x: w.safe.x + 5 * Math.cos(i / 57), y: w.safe.y + 5 * Math.sin(i / 57) })
    Object.assign(b, w.safe)
    a.plan.action = 'Attack'
    fight(w, a, b)
    assert.ok(!inSafe(w, a) && walkable(w, a))
  }
})
test('a dense run never places individuals or plants in open water', () => {
  const w = initialize(createWorld({ width: 900, population: 150, perception: 75 }))
  for (let i = 0; i < 400; i++) {
    assert.ok(w.agents.every((a) => walkable(w, a)))
    assert.ok(w.plants.every((p) => !channel(w, p)))
    step(w)
  }
})
test('roster is unique, reproducible, and includes both sexes', () => {
  const w = createWorld({ population: 150 })
  assert.deepEqual(w.roster, createWorld({ population: 150 }).roster)
  assert.notDeepEqual(w.roster, createWorld({ population: 150, seed: 77 }).roster)
  assert.equal(new Set(w.roster.map((p) => p.name)).size, 150)
  assert.deepEqual(new Set(w.roster.map((p) => p.sex)), new Set(['Male', 'Female']))
  for (const a of w.agents) assert.equal(label(w, a.id), a.name + ' ' + tag(a.id))
})
test('TXT exports preserve the full timeline, names after death, and selected filters', () => {
  const w = createWorld({ population: 2 })
  const [a, b] = w.agents
  w.tick = 10
  record(w, 'Sharing', '#01 gave water to #02', a, b)
  w.tick = 20
  a.health = 0.0001
  a.water = 0
  step(w)
  assert.ok(!w.agents.includes(a))
  for (let i = 0; i < 10001; i++) record(w, 'World', 'Entry ' + i)
  const full = eventLogText(w, w.events)
  const rows = full
    .trimEnd()
    .split('\n')
    .filter((line) => !line.startsWith('#'))
  assert.equal(rows.length, w.events.length + 1)
  assert.ok(rows[1].startsWith('0\t'))
  assert.ok(rows[2].includes(a.name + ' #01 gave water to ' + b.name + ' #02'))
  assert.ok(rows.at(-1)?.endsWith('Entry 10000'))
  const filtered = filterEvents(w.events, 'Sharing', a.name.toUpperCase())
  assert.equal(filtered.length, 1)
  const text = eventLogText(w, filtered, 'Sharing', a.name)
  assert.ok(
    text.includes(
      '10\t1.0\tDay 1\t08:06\tSharing\t#01,#02\t' + a.name + ',' + b.name + '\t' + a.sex + ',' + b.sex,
    ),
  )
  assert.ok(!text.includes('Entry 10000'))
  assert.ok(text.includes('Starting world: ' + w.config.seed))
  assert.equal(eventLogText(createWorld(), createWorld().events).includes('Entry 10000'), false)
})

test('personal history distinguishes private activities and shortens names only in the inspector', () => {
  const w = createWorld({ population: 2 })
  const [a, b] = w.agents
  record(w, 'Sharing', '#01 gave water to #02', a, b)
  const events = [...a.recent, { tick: 0, text: 'Consumed food', category: 'World' as const, ids: [1] }]
  const html = eventRows(events, true)
  assert.ok(html.includes(a.name + ' gave water to ' + b.name))
  assert.ok(html.includes('Activity') && html.includes('Consumed food'))
  assert.ok(html.includes('Day 1 · 08:00'))
  assert.ok(!html.includes('#01'))
  assert.ok(eventRows(events).includes(label(w, 1)))
})
