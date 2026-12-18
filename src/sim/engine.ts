import {
  alarmDuration,
  partnerSpacing,
  serving,
  walkingSpeed,
  type World,
  type Agent,
  type Point,
  DT,
  clamp,
  dist,
  pos,
  record,
  tag,
} from './model.ts'
import { advance, constrain, travelDistance } from './navigation.ts'
import { grow, atWater } from './world.ts'
import { observe } from './perception.ts'
import { choose } from './utility.ts'
import { interact, leave } from './social.ts'
import { fight } from './combat.ts'

export function decide(w: World, a: Agent) {
  const previous = a.plan
  const s = observe(w, a)
  a.choices = choose(a, s, w.rng)
  a.plan = a.choices[0]
  if (
    a.plan.action === 'Forage together' &&
    a.plan.item === 'food' &&
    (previous.action !== a.plan.action || previous.other !== a.plan.other || previous.item !== 'food')
  ) {
    const partner = w.agents.find((b) => b.id === a.plan.other)!
    record(w, 'Social', tag(a.id) + ' joined ' + tag(partner.id) + ' in a food search', a, partner)
  }
  a.lastDecision = w.tick
  const hold = a.plan.action === 'Rest' ? 24 : a.plan.action === 'Flee' ? 17 : a.plan.target ? 13 : 4
  a.until = w.tick + hold
  a.next = w.tick + w.config.decisionTicks
}
export function initialize(w: World) {
  for (const a of w.agents) decide(w, a)
  return w
}
function needs(w: World, a: Agent) {
  const c = w.config
  a.food = clamp(a.food - c.hunger * DT)
  a.water = clamp(a.water - c.thirst * DT)
  a.energy = clamp(a.energy - c.fatigue * DT * (a.moving ? 1.35 : 1))
  a.fear = clamp(a.fear - DT * (0.011 + 0.023 * a.traits.aggression))
  a.discomfort = clamp(a.discomfort - DT * 0.008)
  a.taboo *= 0.9998
  if (!a.food || !a.water) {
    a.health = clamp(a.health - DT * ((a.food ? 0 : 0.013) + (a.water ? 0 : 0.022)))
    if (!a.health) a.cause = a.water ? 'Starvation' : 'Dehydration'
  }
}
function walk(w: World, a: Agent, p: Point, stop: number) {
  const d = dist(a, p)
  if (d <= stop && travelDistance(w, a, p) <= stop) return true
  const pace = walkingSpeed(a) * DT * (a.plan.action === 'Flee' ? 1.48 : 1)
  const next = advance(w, a, p, pace)
  a.moving = true
  if (Math.abs(next.x - a.x) > 0.5) a.facing = Math.sign(next.x - a.x)
  Object.assign(a, next)
  return false
}
export function collect(w: World, a: Agent, item: 'food' | 'water') {
  if (a.bag[item] >= w.config.capacity) return false
  if (item === 'food') {
    const i = w.plants.findIndex((p) => dist(a, p) < 19)
    if (i < 0) return false
    w.plants.splice(i, 1)
  } else if (!atWater(w, a)) return false
  a.bag[item]++
  return true
}
function personal(w: World, a: Agent, text: string) {
  a.recent.unshift({ tick: w.tick, category: 'World', text, ids: [a.id] })
  if (a.recent.length > 40) a.recent.pop()
}
function act(w: World, a: Agent) {
  const plan = a.plan,
    { action, item, other } = plan
  const finish = (reason = 'Action complete') => {
    a.next = w.tick + 1
    a.until = 0
    a.reason = reason
  }
  a.moving = false
  if (action === 'Rest') {
    const sheltered = w.shelters.some((p) => dist(p, a) < 33)
    if (a.lastDecision === w.tick && sheltered && a.recent[0]?.text !== 'Resting in shelter')
      personal(w, a, 'Resting in shelter')
    a.energy = clamp(a.energy + DT * (sheltered ? 0.074 : 0.037))
    if (a.food > 0.12 && a.water > 0.12) a.health = clamp(a.health + DT * (sheltered ? 0.021 : 0.004))
    if (a.energy >= 0.98 && a.health > 0.96) finish()
    return
  }
  if (action === 'Collect' || action === 'Consume') {
    if (w.tick - a.lastDecision < 3 || !item) return
    if (action === 'Consume' && a.bag[item]) {
      a.bag[item]--
      a[item] = clamp(a[item] + serving)
      personal(w, a, 'Consumed ' + item)
    } else if (action === 'Collect' && collect(w, a, item)) personal(w, a, 'Collected ' + item)
    finish()
    return
  }
  if (action === 'Leave partnership') {
    const partner = w.agents.find((p) => p.id === other)
    if (partner) leave(w, a, partner)
    finish()
    return
  }
  if (other && (action === 'Regroup' || action === 'Forage together')) {
    if (!a.partners.has(other)) return finish('Partnership ended')
    if (Math.min(a.water, a.food, a.energy, a.health) < 0.15 || a.fear > 0.85)
      return finish('Urgent personal need')
    if (action === 'Regroup' && plan.target) {
      const visible = w.agents.find((b) => b.id === other && b.health > 0 && dist(a, b) <= a.radius)
      if (visible) {
        plan.target = pos(visible)
        const l = a.relations.get(other)!
        Object.assign(l, plan.target, { seen: w.tick })
      }
      if (walk(w, a, plan.target, visible ? partnerSpacing(a) : 8))
        finish(visible ? 'Partner nearby' : 'Reached last sighting')
      return
    }
  }
  if (other && action !== 'Flee' && action !== 'Forage together') {
    const b = w.agents.find((p) => p.id === other && p.health > 0 && dist(p, a) <= a.radius)
    if (!b) {
      if (action === 'Defend') record(w, 'Combat', tag(a.id) + ' escaped contact', a)
      return finish('Target out of sight')
    }
    plan.target = pos(b)
    if (action === 'Rob' && item && !b.bag[item]) return finish('Supplies no longer visible')
    if (action === 'Request resources' && item && (a.bag[item] || !b.bag[item]))
      return finish('Request no longer needed or available')
    if (plan.fulfilled) return finish('Partner accepted offer')
    if (action === 'Share resources' && item && (b[item] >= 0.66 || b.bag[item] >= w.config.capacity))
      return finish('Supplies no longer needed')
    if (walk(w, a, b, 32)) {
      if (['Attack', 'Rob', 'Defend'].includes(action)) fight(w, a, b)
      else interact(w, a, b)
      finish()
    }
    return
  }
  if (
    (action === 'Search for water' && atWater(w, a)) ||
    ((action === 'Search for food' || (action === 'Forage together' && item === 'food')) &&
      w.plants.some((p) => dist(a, p) < 19))
  )
    return finish('Source in reach')
  // Bank memories can be only seven units inside the access area.
  if (!plan.target || walk(w, a, plan.target, action === 'Search for water' ? 2 : 8)) finish()
}
function separate(w: World) {
  for (let i = 0; i < w.agents.length; i++) {
    const a = w.agents[i]
    for (let j = i + 1; j < w.agents.length; j++) {
      const b = w.agents[j],
        dx = a.x - b.x,
        dy = a.y - b.y
      if (Math.abs(dx) > 26 || Math.abs(dy) > 26) continue
      const d = Math.hypot(dx, dy)
      if (d >= 26) continue
      const push = (26 - d) * 0.38
      const x = d ? (dx / d) * push : push,
        y = d ? (dy / d) * push : 0
      Object.assign(a, constrain(w, a, { x: a.x + x, y: a.y + y }))
      Object.assign(b, constrain(w, b, { x: b.x - x, y: b.y - y }))
    }
  }
}
export function step(w: World) {
  w.tick++
  w.pulses = w.pulses.filter((p) => w.tick - p.tick < 14)
  w.growth += w.config.regrowth * DT
  while (w.growth >= 1 - 1e-10) {
    grow(w)
    w.growth = Math.max(0, w.growth - 1)
  }
  for (const a of w.agents) {
    // Sample the interval before this tick's actions can create or break a partnership.
    if (a.partners.size) w.outcomes[a.id - 1].partneredTicks++
    needs(w, a)
  }
  // Rotate first mover to distribute contested resources across IDs.
  for (let i = 0; i < w.agents.length; i++) {
    const a = w.agents[(i + w.tick) % w.agents.length]
    if (!a.health || a.alarmUntil === w.tick + alarmDuration) continue
    if (a.next <= w.tick && a.until <= w.tick) {
      if (a.until) a.reason = 'Commitment elapsed'
      decide(w, a)
    }
    act(w, a)
  }
  for (const a of w.agents)
    if (!a.health) {
      w.outcomes[a.id - 1].death = { tick: w.tick, cause: a.cause!, aggression: a.traits.aggression }
      for (const b of w.agents) if (a.partners.has(b.id)) leave(w, a, b)
      w.counts[a.cause!]++
      record(w, 'Death', tag(a.id) + ' died · ' + a.cause, a)
    }
  w.agents = w.agents.filter((a) => a.health > 0)
  separate(w)
}
