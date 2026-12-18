import { type Agent, type World, type Resource, clamp, record, learn, tag } from './model.ts'
import { relation, adjust, reliability, remember, evidence, perceivedDanger } from './perception.ts'
import { reportArea } from './foraging.ts'

function goodwill(a: Agent, b: Agent) {
  const l = a.relations.get(b.id)
  return (
    0.33 * a.traits.sociability +
    0.34 * (l?.trust ?? 0.38) +
    0.22 * (l?.affinity ?? 0) +
    0.13 * (l?.familiarity ?? 0) -
    0.25 * a.fear -
    0.05 * a.partners.size
  )
}
// Each side's willingness depends on its own temperament and personal evidence.
// Neither side is given access to the other person's private traits.
function commitment(a: Agent, b: Agent, tick: number) {
  const risk = perceivedDanger(a.relations.get(b.id), tick)
  return (1 - 0.82 * a.traits.aggression ** 3) * (1 - 0.9 * risk)
}
export function partnershipChance(proposer: Agent, recipient: Agent, tick: number) {
  const protection =
    (evidence(recipient.victimization, tick) * (0.1 + 0.3 * proposer.strength * proposer.health)) /
    (1 + recipient.partners.size)
  const interest = clamp(goodwill(recipient, proposer) + 0.12 * (1 - recipient.energy) + protection)
  return interest * commitment(proposer, recipient, tick) * commitment(recipient, proposer, tick)
}
export function leave(w: World, a: Agent, b: Agent, betrayal = false) {
  if (!a.partners.delete(b.id)) return
  b.partners.delete(a.id)
  const l = b.relations.get(a.id)
  if (l) adjust(l, betrayal ? 'Betrayed' : 'Parted', -0.09, -0.07)
  if (betrayal) learn(w, b, 'sociability', -0.04)
  record(w, 'Social', tag(a.id) + ' left ' + tag(b.id) + '’s partnership', a, b)
}

export function exchange(w: World, from: Agent, to: Agent, announce = false) {
  const l = relation(to, from, w.tick)
  const weight = 0.13 + 0.62 * l.trust + 0.22 * l.familiarity
  const tell = (message: string) => {
    if (announce) record(w, 'Sharing', tag(from.id) + ' gave ' + tag(to.id) + ' ' + message, from, to)
    return message
  }
  // Pass on first-hand evidence only. A repeated report cannot amplify the
  // original incident or displace a more reliable personal observation.
  let warning
  let strongest = 0.1
  for (const contact of from.relations.values()) {
    if (contact.id === to.id || !contact.witnessed) continue
    const value = evidence(contact.witnessed, w.tick) * weight
    if (value <= strongest || value <= perceivedDanger(to.relations.get(contact.id), w.tick) + 0.05)
      continue
    warning = contact
    strongest = value
  }
  const places = from.memory.filter((m) => m.kind !== 'visited' && m.source !== to.id)
  const wantsFood = !to.bag.food && to.food < 0.65
  if (wantsFood) {
    const food = places
      .filter((m) => m.kind === 'food')
      .sort((x, y) => reliability(y, w.tick) - reliability(x, w.tick))[0]
    if (food && !to.memory.some((m) => m.kind === 'food' && m.x === food.x && m.y === food.y)) {
      remember(to, {
        ...food,
        confidence: weight * reliability(food, w.tick),
        tick: w.tick,
        source: from.id,
      })
      return tell('food coordinates')
    }
  }
  if (warning) {
    const belief = relation(to, warning, w.tick, from.id)
    belief.warning = { tick: w.tick, value: strongest, source: from.id }
    record(
      w,
      'Sharing',
      tag(from.id) + ' warned ' + tag(to.id) + ' about attacks by ' + tag(warning.id),
      from,
      to,
    )
    return 'a warning about an aggressor'
  }
  if (
    from.foodAreas.length &&
    (wantsFood || !places.length || w.rng() < 0.45) &&
    reportArea(from, to, weight, w.tick)
  )
    return tell('a tip about a productive food area')
  const contacts = [...from.relations.values()].filter(
    (n) => n.id !== to.id && n.source !== to.id && n.last !== 'Sighted',
  )
  const report = contacts[Math.floor(w.rng() * contacts.length)]
  if (report && (!places.length || w.rng() < 0.4)) {
    const r = relation(to, report, w.tick, from.id)
    const influence = 0.19 * weight * (1 - 0.8 * r.familiarity) * Math.exp((report.seen - w.tick) / 1800)
    r.trust += influence * (report.trust - r.trust)
    r.affinity += influence * (report.affinity - r.affinity)
    r.fear += influence * (report.fear - r.fear)
    if (r.seen < 0) r.last = 'Heard about ' + tag(report.id) + ' · ' + report.last.split(' · ').at(-1)
    return tell('a report on ' + tag(report.id))
  }
  if (places.length) {
    const m = places[Math.floor(w.rng() * places.length)]
    remember(to, { ...m, confidence: weight * reliability(m, w.tick), tick: w.tick, source: from.id })
    return tell(m.kind === 'danger' ? 'a warning' : m.kind + ' coordinates')
  }
  return tell('a greeting')
}

export function transfer(w: World, a: Agent, b: Agent, item: Resource, stealing = false) {
  if (!a.bag[item] || b.bag[item] >= w.config.capacity) return false
  a.bag[item]--
  b.bag[item]++
  if (stealing) record(w, 'Theft', tag(b.id) + ' stole ' + item + ' from ' + tag(a.id), b, a)
  else {
    record(w, 'Sharing', tag(a.id) + ' gave ' + item + ' to ' + tag(b.id), a, b)
    learn(w, a, 'generosity', 0.026)
  }
  return true
}
export function interact(w: World, a: Agent, b: Agent) {
  const ab = relation(a, b, w.tick),
    ba = relation(b, a, w.tick)
  const { action, item } = a.plan
  a.socialAfter = w.tick + 30 + Math.round(w.rng() * 55)
  let success = true
  let label = 'Greeted'
  if (action === 'Cooperate') {
    if (a.partners.has(b.id)) return
    success = w.rng() < partnershipChance(a, b, w.tick)
    if (success) {
      a.partners.add(b.id)
      b.partners.add(a.id)
      label = 'Joined forces'
      record(w, 'Social', tag(a.id) + ' and ' + tag(b.id) + ' teamed up', a, b)
      exchange(w, b, a)
      exchange(w, a, b)
    }
  } else if ((action === 'Share resources' || action === 'Request resources') && item) {
    const request = action === 'Request resources'
    // A simultaneous offer and request resolve once, whichever arrives first.
    const offered =
      b.plan.action === 'Share resources' &&
      !b.plan.fulfilled &&
      b.plan.other === a.id &&
      b.plan.item === item
    const partnerNeed =
      b.partners.has(a.id) && item === 'food' ? b.traits.loyalty * (b.food - a.food) * 0.7 : 0
    const chance =
      goodwill(b, a) +
      0.55 * b.traits.generosity -
      0.45 * (1 - b[item]) +
      (b.partners.has(a.id) ? 0.18 : 0) -
      (b.bag[item] === 1 ? 0.24 : 0) +
      partnerNeed
    success = request
      ? (offered || w.rng() < chance) && transfer(w, b, a, item)
      : transfer(w, a, b, item)
    if (request && offered && success) {
      b.plan.fulfilled = true
      b.until = 0
      b.next = w.tick + 1
      b.reason = 'Partner accepted offer'
    }
    label = 'Shared ' + item
  } else if (action === 'Share information') {
    label = 'Exchanged information'
    exchange(w, a, b, true)
  } else {
    record(w, 'Social', tag(a.id) + ' greeted ' + tag(b.id), a, b)
  }
  if (success) {
    adjust(ab, label, 0.045, 0.07, -0.04)
    adjust(ba, label, 0.075, 0.09, -0.05)
    if (action !== 'Approach') {
      w.counts.cooperation++
      for (const s of [a, b]) {
        learn(w, s, 'sociability', 0.018)
        if (s.partners.size) learn(w, s, 'loyalty', 0.012)
      }
    }
  } else {
    adjust(ab, 'Refused', -0.065, -0.085)
    learn(w, a, 'sociability', -0.012)
    record(w, 'Social', tag(b.id) + ' declined ' + tag(a.id) + '’s request', a, b)
  }
}
