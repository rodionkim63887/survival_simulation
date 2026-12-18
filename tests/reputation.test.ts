import test from 'node:test'
import assert from 'node:assert/strict'
import { fight } from '../src/sim/combat.ts'
import { createWorld } from '../src/sim/world.ts'
import { evidence, observe, perceivedDanger, relation } from '../src/sim/perception.ts'
import { exchange, partnershipChance } from '../src/sim/social.ts'
import { choose } from '../src/sim/utility.ts'
import { detail } from '../src/view/details.ts'

function encounter() {
  const w = createWorld({ population: 5, maxPlants: 0, damage: 0.02, combatNoise: 0, learning: 0 })
  const [attacker, victim, witness, friend, stranger] = w.agents
  for (const a of w.agents) {
    Object.assign(a, {
      x: 100,
      y: 100,
      health: 1,
      energy: 1,
      food: 1,
      water: 1,
      radius: 150,
      strength: 0.5,
    })
    a.bag = { food: 3, water: 3 }
    Object.assign(a.traits, { aggression: 0.1, carefulness: 0.4, sociability: 0.6 })
  }
  victim.x = 130
  witness.x = 170
  friend.x = 600
  stranger.x = 610
  attacker.plan = { action: 'Attack', other: victim.id, score: 1, why: 'Test' }
  return { w, attacker, victim, witness, friend, stranger }
}

test('only observers of the initial attack learn who started it, and counterattacks do not count', () => {
  const { w, attacker, victim, witness, friend, stranger } = encounter()
  friend.x = 265 // can see the victim but not the attacker
  fight(w, attacker, victim)
  const danger = () => perceivedDanger(witness.relations.get(attacker.id), w.tick)
  const once = danger()
  assert.ok(once > 0)
  assert.ok(!friend.relations.has(attacker.id) && !stranger.relations.has(attacker.id))
  victim.plan = { action: 'Defend', other: attacker.id, score: 1, why: 'Test' }
  fight(w, victim, attacker)
  assert.equal(perceivedDanger(witness.relations.get(victim.id), 0), 0)
  assert.equal(evidence(attacker.victimization, 0), 0)
  assert.equal(danger(), once)
  fight(w, attacker, victim)
  assert.ok(danger() > once)
  w.tick += 12000
  assert.ok(danger() < once)
})

test('warnings are personal, trust-weighted and cannot be amplified by repetition or relaying', () => {
  const { w, attacker, victim, witness, friend, stranger } = encounter()
  fight(w, attacker, victim)
  fight(w, attacker, victim)
  const source = relation(friend, witness, 0)
  source.trust = 0.2
  exchange(w, witness, friend)
  const belief = friend.relations.get(attacker.id)!
  const weak = perceivedDanger(belief, w.tick)
  assert.ok(weak > 0)
  assert.equal(belief.seen, -1)
  source.trust = source.familiarity = 1
  exchange(w, witness, friend)
  const strong = perceivedDanger(belief, w.tick)
  assert.ok(strong > weak)
  assert.equal(belief.warning?.source, witness.id)
  exchange(w, witness, friend)
  assert.equal(perceivedDanger(belief, w.tick), strong)
  assert.equal(w.events.filter((e) => e.text.includes('warned')).length, 2)
  assert.match(detail(friend, w, 'Social'), /Warning from/)
  exchange(w, friend, stranger)
  assert.equal(perceivedDanger(stranger.relations.get(attacker.id), w.tick), 0)
  assert.ok(perceivedDanger(belief, 10000) < weak)
  // Only after a sighting can a warning trigger flight from this individual.
  const options = () => choose(friend, observe(w, friend), () => 0.5)
  assert.ok(!options().some((p) => p.other === attacker.id))
  attacker.x = 630
  attacker.plan = { action: 'Rest', score: 1, why: 'Test' }
  friend.traits.carefulness = 1
  const avoid = options()[0]
  assert.equal(avoid.action, 'Flee')
  assert.equal(avoid.other, attacker.id)
  assert.match(avoid.why, /reputation/)
})

test('only nearby, visible and capable partners deter attacks and robberies', () => {
  const { w, attacker, victim, witness } = encounter()
  attacker.strength = 1
  attacker.traits.aggression = 1
  attacker.traits.carefulness = 0.1
  attacker.bag.water = 0
  attacker.water = 0.5
  victim.x = 220
  // Keep familiarity constant across repeated observations of the same target.
  relation(attacker, victim, 0).familiarity = 1
  const scores = () => {
    const options = choose(attacker, observe(w, attacker), () => 0.5)
    return ['Attack', 'Rob'].map(
      (action) => options.find((p) => p.action === action && p.other === victim.id)!.score,
    )
  }
  const alone = scores()
  victim.partners.add(witness.id)
  witness.partners.add(victim.id)
  witness.x = 260
  assert.deepEqual(scores(), alone)
  witness.x = 150
  assert.deepEqual(scores(), alone)
  witness.x = 200
  witness.energy = 0.1
  assert.deepEqual(scores(), alone)
  witness.energy = 1
  const protectedScores = scores()
  assert.ok(protectedScores.every((v, i) => v < alone[i]))
})

test('a repeatedly attacked character prefers a stronger potential protector and still prioritizes food', () => {
  const { w, attacker, victim, friend, stranger } = encounter()
  attacker.x = 500
  friend.x = 100
  stranger.x = 160
  friend.strength = 1
  stranger.strength = 0.15
  const options = () => choose(victim, observe(w, victim), () => 0.5)
  const score = () => options().find((p) => p.action === 'Cooperate' && p.other === friend.id)!.score
  const baseline = score()
  victim.victimization = { tick: 0, value: 0.42 }
  const once = score()
  victim.victimization.value = 0.84
  assert.ok(score() > once && once > baseline)
  const best = options()[0]
  assert.equal(best.action, 'Cooperate')
  assert.equal(best.other, friend.id)
  victim.food = 0.02
  assert.equal(options()[0].action, 'Consume')
})

test('aggression on either side and observed hostility reduce partnership chances without a ban', () => {
  const { w, attacker, victim, witness } = encounter()
  const chance = () => partnershipChance(attacker, witness, 0)
  const baseline = chance()
  attacker.traits.aggression = 1
  assert.ok(chance() > 0 && chance() < baseline)
  attacker.traits.aggression = 0.1
  witness.traits.aggression = 1
  assert.ok(chance() > 0 && chance() < baseline)
  witness.traits.aggression = 0.1
  fight(w, attacker, victim)
  assert.ok(chance() < baseline)
})
