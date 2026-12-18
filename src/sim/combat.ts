import {
  alarmDuration,
  supportRange,
  type Agent,
  type World,
  clamp,
  dist,
  pos,
  record,
  tag,
  learn,
} from './model.ts'
import { adjust, relation, remember, witnessAttack } from './perception.ts'
import { dryTarget, travelDistance } from './navigation.ts'
import { inSafe } from './world.ts'
import { leave, transfer } from './social.ts'

function support(w: World, a: Agent, b: Agent) {
  const allies = w.agents.filter(
    (p) =>
      p.health > 0 &&
      a.partners.has(p.id) &&
      !b.partners.has(p.id) &&
      !inSafe(w, p) &&
      travelDistance(w, a, p) < Math.min(supportRange, p.radius) &&
      dist(p, b) < p.radius &&
      p.energy > 0.15,
  )
  let power = 0
  for (const p of allies) {
    if (
      w.rng() >
      0.06 + p.traits.loyalty * 0.42 + (p.relations.get(a.id)?.trust ?? 0) * 0.35 - p.fear * 0.4
    )
      continue
    power += 0.08 + 0.14 * p.strength
    p.energy -= 0.07
    adjust(relation(a, p, w.tick), 'Assisted', 0.12, 0.15)
    w.counts.cooperation++
    record(w, 'Social', tag(p.id) + ' backed up ' + tag(a.id), p, a)
  }
  return Math.min(0.52, power)
}
function power(w: World, a: Agent, b: Agent) {
  return (
    0.23 +
    0.38 * a.strength +
    0.33 * a.experience +
    0.25 * a.health +
    0.19 * a.energy -
    0.22 * a.fear +
    support(w, a, b) +
    w.config.combatNoise * (w.rng() * 2 - 1)
  )
}
export function fight(w: World, a: Agent, b: Agent) {
  const defense = a.plan.action === 'Defend'
  if (defense && (a.attackedBy !== b.id || a.alarmUntil <= w.tick)) return
  a.fightAfter = w.tick + 42
  if (inSafe(w, a) || inSafe(w, b)) {
    if (defense) return
    const theta = Math.atan2(a.y - w.safe.y, a.x - w.safe.x)
    const d = w.radius + w.config.expulsion
    Object.assign(
      a,
      dryTarget(w, { x: w.safe.x + Math.cos(theta) * d, y: w.safe.y + Math.sin(theta) * d }),
    )
    a.bag = { food: 0, water: 0 }
    a.discomfort = clamp(a.discomfort + w.config.punishment)
    a.taboo = clamp(a.taboo + 0.2 + 0.45 * a.traits.adaptability)
    w.counts.violations++
    record(w, 'Violation', tag(a.id) + ' expelled for attacking ' + tag(b.id), a)
    learn(w, a, 'aggression', -0.022)
    return
  }
  if (!defense) {
    w.counts.attacks++
    witnessAttack(w, a, b)
    leave(w, a, b, true)
    b.attackedBy = a.id
    b.alarmUntil = w.tick + alarmDuration
    b.next = w.tick + 1
    b.until = 0
    b.reason = 'Interrupted by attack'
  } else a.alarmUntil = 0
  adjust(relation(b, a, w.tick), defense ? 'Fought' : 'Attacked', -0.46, -0.63, 0.36)
  adjust(relation(a, b, w.tick), 'Conflict', -0.15, -0.23, 0.06)
  for (const p of [a, b]) {
    remember(p, { ...pos(b), tick: w.tick, kind: 'danger', confidence: 1 })
    p.energy = clamp(p.energy - 0.12)
    p.fear = clamp(p.fear + (p === a ? 0.12 : 0.34) * (1 - 0.74 * p.traits.aggression))
  }
  const [winner, loser] = power(w, a, b) > power(w, b, a) ? [a, b] : [b, a]
  loser.health = clamp(loser.health - w.config.damage * (0.78 + 0.45 * winner.strength))
  winner.health = clamp(winner.health - w.config.damage * (0.08 + 0.25 * loser.strength))
  loser.discomfort = clamp(loser.discomfort + 0.32)
  winner.experience = clamp(winner.experience + 0.055 * (1 - winner.experience))
  record(
    w,
    'Combat',
    tag(a.id) +
      (defense ? ' countered ' : ' attacked ') +
      tag(b.id) +
      (winner === a ? ' and won' : ' and lost'),
    a,
    b,
  )
  learn(w, loser, 'carefulness', 0.045)
  if (winner === a && !defense) learn(w, winner, 'aggression', 0.037)
  if (winner === a && a.plan.action === 'Rob' && a.plan.item) transfer(w, b, a, a.plan.item, true)
  w.outcomes[winner.id - 1].wins++
  // Both fighters take damage. Even the winner can die, including in a mutual kill.
  const aggressor = defense ? b : a
  for (const victim of [a, b]) {
    if (victim.health) continue
    victim.cause = 'Injury'
    const opponent = victim === a ? b : a
    w.outcomes[opponent.id - 1].kills++
    w.outcomes[victim.id - 1].fatalRole = victim === aggressor ? 'Aggressor' : 'Defender'
  }
}
