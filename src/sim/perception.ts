import {
  type Agent,
  type World,
  type Memory,
  type Relation,
  type Point,
  dist,
  pos,
  clamp,
  learn,
} from './model.ts'
import { atWater, riverBank, inSafe } from './world.ts'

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
    if (
      remember(a, { ...pos(p), kind, tick, confidence: 1 }) &&
      tick > 0 &&
      kind !== 'visited' &&
      a.plan.action === 'Explore'
    )
      learn(w, a, 'curiosity', 0.006)
  }
  const plants = w.plants.filter(near)
  plants.forEach((p) => add(p, 'food'))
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
  const people = w.agents
    .filter((b) => b !== a && b.health > 0 && near(b))
    .map((b) => {
      const l = relation(a, b, tick)
      const hostile = b.plan.action === 'Attack' || b.plan.action === 'Rob'
      if (hostile) remember(a, { ...pos(b), kind: 'danger', tick, confidence: 0.65 })
      const ally = a.partners.has(b.id)
      return {
        ...pos(b),
        id: b.id,
        l,
        ally,
        hostile,
        against: hostile ? b.plan.other : undefined,
        health: b.health,
        energy: b.energy,
        strength: b.strength,
        bag: { ...b.bag },
        food: b.food,
        water: b.water,
        task: ally ? b.plan.action : undefined,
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
