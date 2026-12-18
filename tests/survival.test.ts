import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../src/sim/world.ts'
import { fight } from '../src/sim/combat.ts'
import { step } from '../src/sim/engine.ts'
import { survivalStats } from '../src/sim/stats.ts'
import { survivalView } from '../src/view/survival.ts'

function duel() {
  const w = createWorld({ population: 2, combatNoise: 0, learning: 0 })
  const [a, b] = w.agents
  for (const p of [a, b])
    Object.assign(p, { x: 100, y: 100, energy: 1, strength: 0, experience: 0, next: 1000 })
  a.strength = 1
  a.plan = { action: 'Attack', score: 1, why: 'Test', other: b.id }
  return { w, a, b }
}

test('combat wins and kills are distinct and survive removal of both participants', () => {
  const { w, a, b } = duel()
  fight(w, a, b)
  assert.equal(w.outcomes[0].wins, 1)
  assert.equal(w.outcomes[0].kills, 0)
  a.health = b.health = 0.001
  fight(w, a, b)
  step(w)
  const stats = survivalStats(w)
  assert.equal(w.agents.length, 0)
  assert.deepEqual(
    stats.characters.map((p) => [p.wins, p.kills]),
    [
      [2, 1],
      [0, 1],
    ],
  )
  assert.deepEqual(stats.deaths, { Aggressor: 1, Defender: 1 })
  assert.equal(stats.aggression.living, null)
  assert.doesNotMatch(survivalView(w), /NaN|Infinity|undefined/)
})

test('a lethal counterattack credits the defender and preserves the original roles', () => {
  const { w, a, b } = duel()
  fight(w, a, b)
  a.health = 0.05
  a.strength = 0
  b.strength = 1
  b.plan = { action: 'Defend', score: 1, why: 'Test', other: a.id }
  fight(w, b, a)
  step(w)
  const stats = survivalStats(w)
  assert.deepEqual(stats.deaths, { Aggressor: 1, Defender: 0 })
  assert.equal(stats.characters[1].kills, 1)
  assert.equal(stats.characters[1].wins, 1)
  assert.equal(w.counts.attacks, 1)
})

test('a blocked robbery awards nothing and a lethal robbery counts as an attack', () => {
  const { w, a, b } = duel()
  a.plan.action = 'Rob'
  Object.assign(a, w.safe)
  fight(w, a, b)
  assert.equal(w.outcomes[0].wins, 0)
  Object.assign(a, { x: 110, y: 100 })
  b.health = 0.05
  fight(w, a, b)
  step(w)
  assert.deepEqual(survivalStats(w).deaths, { Aggressor: 0, Defender: 1 })
  assert.equal(w.outcomes[0].kills, 1)
  assert.equal(w.outcomes[0].wins, 1)
})

test('lifetime partnerships and aggression freeze at death while survivors continue changing', () => {
  const { w, a, b } = duel()
  assert.equal(survivalStats(w).aggression.dead, null)
  assert.doesNotMatch(survivalView(w), /NaN|Infinity|undefined/)
  step(w)
  a.partners.add(b.id)
  b.partners.add(a.id)
  a.food = 0
  a.health = 0.0001
  a.traits.aggression = 0.8
  step(w)
  assert.deepEqual(survivalStats(w).cooperative, { alive: 1, total: 2 })
  b.traits.aggression = 0.3
  step(w)
  const stats = survivalStats(w)
  assert.deepEqual(stats.aggression, { living: 0.3, dead: 0.8 })
  assert.deepEqual(stats.deaths, { Aggressor: 0, Defender: 0 })
  assert.equal(stats.characters[0].partnered, 0.5)
  assert.deepEqual(stats.independent, { alive: 1, total: 1 })
  assert.deepEqual(stats.cooperative, { alive: 0, total: 1 })
  assert.match(survivalView(w), /Dead · Starvation/)
  assert.equal(survivalStats(createWorld()).characters[0].wins, 0)
})
