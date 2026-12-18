import {
  type Agent,
  type World,
  type Memory,
  type Relation,
  type Evidence,
  type Point,
  dist,
  pos,
  clamp,
  learn,
  supportRange,
} from './model.ts'
import { atWater, riverBank, inSafe } from './world.ts'
import { travelDistance } from './navigation.ts'
import { checkAreas, discoverFood } from './foraging.ts'

export const reliability = (m: Memory, tick: number) =>
  m.confidence * Math.exp((m.tick - tick) / (m.kind === 'food' ? 460 : 1700))
export function remember(a: Agent, m: Memory) {
  const i = a.memory.findIndex(
    (n) => n.kind === m.kind && dist(m, n) < (m.kind === 'food' ? 5 : m.kind === 'shelter' ? 12 : 45),
  )
  if (i >= 0) {
    if (reliability(a.memory[i], m.tick) > m.confidence) return false
    a.memory.splice(i, 1)
  }
  a.memory.push(m)
  if (a.memory.length > 120) a.memory.shift()
  return i < 0
}
export function relation(a: Agent, b: Point & { id: number }, tick: number, source?: number): Relation {
  let l = a.relations.get(b.id)
  if (!l) {
    l = {
      id: b.id,
      ...pos(b),
      trust: 0.38,
      affinity: 0,
      familiarity: 0,
      fear: 0,
      seen: -1,
      updated: tick,
      last: source ? 'Report' : 'Sighted',
      conflicts: 0,
      refused: 0,
      helped: 0,
      source,
    }
    a.relations.set(b.id, l)
  }
  if (!source) {
    l.familiarity = clamp(l.familiarity + 0.003)
    Object.assign(l, pos(b), { seen: tick, updated: tick, source: undefined })
  }
  return l
}
export function adjust(l: Relation, label: string, trust: number, affinity: number, fear = 0) {
  l.trust = clamp(l.trust + trust)
  l.affinity = clamp(l.affinity + affinity, -1, 1)
  l.fear = clamp(l.fear + fear)
  l.familiarity = clamp(l.familiarity + 0.06)
  l.last = label
  if (trust > 0) l.helped++
  else if (fear > 0) l.conflicts++
  else if (trust < 0) l.refused++
}
export function evidence(memory: Evidence | undefined, tick: number) {
  return memory ? memory.value * Math.exp((memory.tick - tick) / 3600) : 0
}
export function perceivedDanger(l: Relation | undefined, tick: number) {
  return Math.max(evidence(l?.witnessed, tick), evidence(l?.warning, tick))
}

// Only an actual initiating strike identifies an aggressor. A bystander must
// see both participants. Seeing a counterattack never incriminates the victim.
export function witnessAttack(w: World, attacker: Agent, victim: Agent) {
  const tick = w.tick
  victim.victimization = { tick, value: clamp(evidence(victim.victimization, tick) + 0.42) }
  for (const observer of w.agents) {
    if (observer === attacker || !observer.health) continue
    if (
      observer !== victim &&
      (dist(observer, attacker) > observer.radius || dist(observer, victim) > observer.radius)
    )
      continue
    const l = relation(observer, attacker, tick)
    l.witnessed = {
      tick,
      value: clamp(evidence(l.witnessed, tick) + (observer === victim ? 0.55 : 0.34)),
    }
  }
}

export type Sight = ReturnType<typeof observe>
export function observe(w: World, a: Agent) {
  const tick = w.tick,
    near = (p: Point) => dist(a, p) <= a.radius
  a.memory = a.memory.filter(
    (m) =>
      reliability(m, tick) > 0.07 &&
      !(m.kind === 'food' && near(m) && !w.plants.some((p) => dist(m, p) < 1)),
  )
  const add = (p: Point, kind: Memory['kind']) => {
    const confirmed =
      kind === 'food' &&
      a.memory.some((m) => m.kind === 'food' && m.source !== undefined && dist(m, p) < 5)
    const fresh = remember(a, { ...pos(p), kind, tick, confidence: 1 })
    if (kind === 'food' && (fresh || confirmed)) discoverFood(a, p, tick)
    if (fresh && tick > 0 && kind !== 'visited' && a.plan.action === 'Explore')
      learn(w, a, 'curiosity', 0.006)
  }
  const plants = w.plants.filter(near)
  plants.forEach((p) => add(p, 'food'))
  checkAreas(a, plants, tick)
  const shelters = w.shelters.filter(near)
  shelters.forEach((p) => add(p, 'shelter'))
  const bank = riverBank(w, a)
  if (near(bank) || atWater(w, a)) add(bank, 'water')
  add(a, 'visited')
  for (const l of a.relations.values()) {
    const decay = Math.exp((l.updated - tick) / 4000)
    l.trust = 0.38 + (l.trust - 0.38) * decay
    l.affinity *= decay
    l.familiarity *= decay
    l.fear *= decay * decay
    l.updated = tick
  }
  const visible = w.agents.filter((b) => b !== a && b.health > 0 && near(b))
  const people = visible.map((b) => {
    const l = relation(a, b, tick)
    const hostile = b.plan.action === 'Attack' || b.plan.action === 'Rob'
    if (hostile) remember(a, { ...pos(b), kind: 'danger', tick, confidence: 0.65 })
    const ally = a.partners.has(b.id)
    // Close partners moving together are visible. Their private trust and
    // willingness to join an actual fight are unknown to the observer.
    let support = 0
    if (b.partners.size)
      for (const p of visible) {
        if (!b.partners.has(p.id) || a.partners.has(p.id) || p.energy <= 0.15 || inSafe(w, p)) continue
        if (travelDistance(w, b, p) < supportRange)
          support += (0.52 + 0.48 * p.strength) * (0.5 + 0.5 * p.health)
      }
    l.foodNeed = ally && !b.bag.food ? clamp((0.66 - b.food) / 0.5) : 0
    return {
      ...pos(b),
      id: b.id,
      l,
      ally,
      support,
      hostile,
      against: hostile ? b.plan.other : undefined,
      health: b.health,
      energy: b.energy,
      strength: b.strength,
      bag: { ...b.bag },
      food: b.food,
      water: b.water,
      task: ally ? b.plan.action : undefined,
      helpingMe:
        ally && b.plan.action === 'Forage together' && b.plan.item === 'food' && b.plan.other === a.id,
      offeringFood:
        ally && b.plan.action === 'Share resources' && b.plan.item === 'food' && b.plan.other === a.id,
      destination: ally && b.plan.target ? pos(b.plan.target) : undefined,
      safe: inSafe(w, b),
    }
  })
  return {
    tick,
    people,
    plants,
    shelters,
    safe: inSafe(w, a),
    water: atWater(w, a),
    bank: { ...bank, kind: 'water', tick, confidence: 1 } as Memory,
    width: w.width,
    height: w.height,
    capacity: w.config.capacity,
    depletion: { food: w.config.hunger, water: w.config.thirst },
  }
}
