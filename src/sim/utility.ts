import {
  type Agent,
  type Point,
  type Plan,
  type Action,
  clamp,
  dist,
  pos,
  tag,
  partnerSpacing,
  serving,
  walkingSpeed,
} from './model.ts'
import { dryTarget, travelDistance } from './navigation.ts'
import { type Sight, reliability } from './perception.ts'

// The chooser receives only personal state, observations and a seeded noise source.
export function choose(a: Agent, s: Sight, r: () => number): Plan[] {
  const t = a.traits,
    options: Plan[] = []
  const dangers = a.memory.filter((m) => m.kind === 'danger')
  const risk = (p: Point) =>
    dangers.reduce((v, m) => Math.max(v, clamp(1 - dist(p, m) / 140) * reliability(m, s.tick)), 0)
  const danger = risk(a)
  function offer(
    action: Action,
    value: number,
    why: string,
    target?: Point,
    other?: number,
    item?: Plan['item'],
    context = '',
  ) {
    const cost = target ? risk(target) * t.carefulness * 0.32 : 0
    const momentum = action === a.plan.action && other === a.plan.other && a.moving ? 0.09 : 0
    const jitter = r() * 0.096
    const score = Math.max(0, value - cost + momentum + jitter)
    const breakdown =
      'Base ' +
      value.toFixed(3) +
      ' · risk −' +
      cost.toFixed(3) +
      ' · inertia +' +
      momentum.toFixed(3) +
      ' · noise +' +
      jitter.toFixed(3) +
      context
    options.push({ action, score, breakdown, why, target: target && pos(target), other, item })
  }
  function destination(away?: Point) {
    let best = pos(a),
      high = -Infinity
    const visited = a.memory.filter((m) => m.kind === 'visited')
    for (let k = 0; k < 9; k++) {
      const theta = r() * Math.PI * 2,
        d = a.radius * (0.65 + 1.45 * r())
      const p = dryTarget(s, {
        x: clamp(a.x + Math.cos(theta) * d, 18, s.width - 18),
        y: clamp(a.y + Math.sin(theta) * d, 24, s.height - 18),
      })
      const novelty = visited.reduce(
        (v, m) => Math.min(v, dist(p, m) / 150 + 1 - reliability(m, s.tick)),
        1,
      )
      const value =
        novelty * t.curiosity +
        (0.3 * dist(p, a)) / d -
        risk(p) * t.carefulness +
        (away ? dist(p, away) / 150 : 0) +
        r() * 0.32
      if (value > high) {
        high = value
        best = p
      }
    }
    return best
  }
  const roam =
    a.plan.target &&
    a.moving &&
    ['Explore', 'Search for food', 'Search for water'].includes(a.plan.action) &&
    dist(a, a.plan.target) > 12
      ? a.plan.target
      : destination()
  offer(
    'Explore',
    0.16 + 0.16 * t.curiosity + 0.23 * a.discomfort,
    'Curiosity and unfamiliar terrain',
    roam,
  )
  if (danger > 0.1)
    offer(
      'Avoid danger',
      danger * (0.23 + 0.63 * t.carefulness) + a.discomfort * 0.3,
      'Remembered conflict',
      destination(),
    )
  const shortage = Math.max(1 - a.food, 1 - a.water)
  function bestPlace(kind: 'food' | 'water' | 'shelter') {
    const places = a.memory.filter((m) => m.kind === kind)
    // Compare mapped access with other remembered banks, including local danger.
    if (kind === 'water') places.unshift(s.bank)
    return places
      .map((m) => ({
        m,
        value: reliability(m, s.tick) - travelDistance(s, a, m) / 1400 - t.carefulness * risk(m) * 0.6,
      }))
      .sort((x, y) => y.value - x.value)[0]?.m
  }
  for (const item of ['food', 'water'] as const) {
    const need = 1 - a[item],
      stock = a.bag[item],
      m = bestPlace(item)
    const available = item === 'water' ? s.water : s.plants.some((p) => dist(a, p) < 19)
    if (stock > 0)
      offer(
        'Consume',
        // Avoid wasting most of a serving when supplies are scarce.
        3.6 * need ** 2 * clamp((need - serving + 0.13) / 0.13),
        'Low ' + (item === 'food' ? 'food satisfaction' : 'hydration'),
        undefined,
        undefined,
        item,
      )
    if (stock >= s.capacity) continue
    const space = 1 - stock / s.capacity
    if (available) {
      offer(
        'Collect',
        0.96 + 0.25 * space + (stock ? 0 : 2.4 * need ** 2),
        'Stock up on ' + item + ' · carrying ' + stock + '/' + s.capacity,
        undefined,
        undefined,
        item,
      )
    } else {
      // Budget for reaching a source, including the extra uncertainty of
      // scouting for food. Carried servings buy time for other activities.
      const distance = m ? travelDistance(s, a, m) : 3 * a.radius
      const travelLoss = (s.depletion[item] * distance) / walkingSpeed(a)
      const projected = clamp(need + travelLoss - serving * stock)
      const opportunity = m ? clamp(1 - distance / 240) : 0
      const reserve = 0.08 + 0.23 * space + (stock ? 0 : 0.13) + 0.45 * opportunity
      const drive = reserve + 2.1 * projected ** 2 + (stock ? 0 : 0.32 * need ** 2)
      offer(
        item === 'food' ? 'Search for food' : 'Search for water',
        drive,
        m === s.bank
          ? 'Known riverbank'
          : m
            ? (m.source ? 'Tip from ' + tag(m.source) : 'Remembered ' + item) +
              ' · ' +
              Math.round(100 * reliability(m, s.tick)) +
              '% confidence'
            : 'No known source · scouting',
        m ?? roam,
        undefined,
        item,
        ` · carrying ${stock}/${s.capacity} · estimated travel cost ${Math.round(travelLoss * 100)} pts`,
      )
    }
  }
  const shelter = bestPlace('shelter')
  const tired = (1 - a.energy) ** 2 + 0.45 * (1 - a.health) + 0.31 * a.discomfort
  const indoors = s.shelters.some((p) => dist(p, a) < 33)
  if (shelter && !indoors) offer('Seek shelter', tired + 0.12, 'Recovery at a known shelter', shelter)
  offer(
    'Rest',
    tired * (indoors ? 1.65 : 0.84) +
      (indoors ? 0.14 : 0) +
      (a.plan.action === 'Rest' && a.energy < 0.85 ? 0.2 : 0),
    indoors ? 'Sheltered recovery' : 'Fatigue or injury',
  )
  // Shared travel competes with personal needs. Near exhaustion or danger,
  // even a loyal individual has little incentive to keep pace.
  const pressure = Math.max(shortage, 1 - a.energy, 1 - a.health, a.fear, danger * t.carefulness)
  const availableForTravel = 1 - clamp((pressure - 0.32) / 0.48)
  const lastEnemy = s.tick < a.alarmUntil ? a.attackedBy : undefined
  for (const b of s.people) {
    const { l, ally, id } = b,
      d = travelDistance(s, a, b),
      nearby = clamp(1 - d / a.radius)
    const bond = l.trust * 0.55 + l.affinity * 0.3 + l.familiarity * 0.15
    const relative =
      a.strength -
      b.strength +
      0.6 * (a.health - b.health) +
      0.3 * (a.energy - b.energy) +
      a.experience * 0.45
    const threat = b.against === a.id || id === lastEnemy
    const nervous = l.fear * 0.5 + a.fear * 0.4 + t.carefulness * clamp(-relative) * 0.45
    const friend = s.people.find((p) => p.ally && (b.against === p.id || p.against === id))
    if (threat || l.fear > 0.15 || b.hostile) {
      offer(
        'Flee',
        (threat ? 0.64 : 0.06) + nervous + nearby * 0.16,
        'Threat from ' + tag(id),
        destination(b),
        id,
      )
      if (id === lastEnemy)
        offer(
          'Defend',
          1.13 + 0.3 * relative + 0.21 * t.aggression - a.fear * 0.3,
          'Counter an actual attack',
          b,
          id,
        )
    }
    if (ally) {
      if (b.destination && ['Search for food', 'Search for water', 'Explore'].includes(b.task!))
        offer(
          'Forage together',
          availableForTravel * (0.15 + 0.23 * t.sociability + 0.25 * t.loyalty + 0.2 * bond),
          'Partner searching · ' + b.task,
          b.destination,
          id,
        )
    }
    if (s.tick >= a.socialAfter) {
      const interest =
        0.07 + 0.16 * t.sociability + 0.16 * nearby + 0.14 * bond - nervous - 0.22 * shortage
      if (l.familiarity < 0.15)
        offer('Approach', interest + 0.15 * t.curiosity, 'Meet an unfamiliar neighbor', b, id)
      if (!ally)
        offer(
          'Cooperate',
          interest + 0.12 * t.sociability + 0.1 * l.familiarity - 0.09 * a.partners.size,
          'Mutual aid and trust',
          b,
          id,
        )
      if (a.memory.some((m) => m.kind !== 'visited') || a.relations.size > 1)
        offer(
          'Share information',
          interest + (ally ? 0.15 : 0.015),
          'Familiarity and local knowledge',
          b,
          id,
        )
      for (const item of ['food', 'water'] as const) {
        if (a.bag[item] && b.bag[item] < s.capacity && b[item] < 0.66)
          offer(
            'Share resources',
            interest +
              (1 - b[item]) * (0.64 * t.generosity + (ally ? 0.31 : 0)) -
              0.24 * (1 - a[item]) -
              (a.bag[item] === 1 ? 0.24 : 0) -
              (b.bag[item] ? 0.18 : 0),
            'Neighbor needs ' + item,
            b,
            id,
            item,
          )
        if (!a.bag[item] && b.bag[item] && a[item] < 0.6)
          offer(
            'Request resources',
            interest + (1 - a[item]) ** 2 * 2.75 + (ally ? 0.38 : 0.1) + 0.32 * nearby,
            'Short of ' + item,
            b,
            id,
            item,
          )
      }
    }
    if (s.tick < a.fightAfter) continue
    const urge =
      0.53 * t.aggression ** 2 +
      0.19 * relative +
      0.19 * nearby +
      0.16 * shortage -
      0.24 * t.carefulness -
      0.37 * bond -
      0.32 * a.fear -
      (ally ? 0.25 + 0.32 * t.loyalty : 0) -
      0.26 -
      (s.safe || b.safe ? 0.12 + 0.9 * a.taboo : 0)
    const aid = friend ? 0.16 + 0.4 * t.loyalty : 0
    offer(
      'Attack',
      urge + aid,
      friend ? 'Assist ' + tag(friend.id) : 'Strength, hostility and risk',
      b,
      id,
    )
    if (b.bag.food || b.bag.water) {
      const item = b.bag.food && (!b.bag.water || a.food < a.water) ? 'food' : 'water'
      if (a.bag[item] < s.capacity)
        offer(
          'Rob',
          urge + 0.14 + (1 - a[item]) ** 2 * (a.bag[item] ? 0.2 : 1.55),
          'Visible ' + item + ' and personal need',
          b,
          id,
          item,
        )
    }
  }
  for (const id of a.partners) {
    const l = a.relations.get(id)
    if (!l) continue
    const gap = dist(a, l)
    const spacing = partnerSpacing(a)
    const age = s.tick - l.seen
    const confidence = Math.exp(-age / 200)
    // A missing partner's last position goes stale. Never read its live
    // coordinates from the roster or turn the group into a fixed formation.
    if (l.seen >= 0 && confidence > 0.1 && gap > spacing * 1.3) {
      const separation = clamp((gap - spacing) / (0.5 * a.radius))
      const motivation =
        0.31 + 0.25 * t.loyalty + 0.15 * t.sociability + 0.17 * l.trust + 0.11 * l.affinity
      const detour = Math.max(0, travelDistance(s, a, l) - gap)
      const pull =
        motivation * (0.68 + 0.5 * separation) * confidence * availableForTravel - detour / 1600
      offer(
        'Regroup',
        pull,
        (age ? 'Last seen ' + (age / 10).toFixed(1) + 's ago' : 'Stay close to partner') +
          ' · ' +
          Math.round(gap) +
          ' units away · ' +
          Math.round(pressure * 100) +
          '% personal urgency',
        l,
        id,
      )
    }
    offer(
      'Leave partnership',
      0.23 +
        0.22 * shortage +
        0.18 * a.discomfort +
        0.13 * a.partners.size -
        0.3 * l.trust -
        0.32 * t.loyalty -
        0.18 * l.affinity +
        0.25 * clamp((s.tick - l.seen) / 900),
      'Commitment cost and time apart',
      undefined,
      id,
    )
  }
  return options.sort((x, y) => y.score - x.score)
}
