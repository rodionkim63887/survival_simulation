import { type World, traits } from './model.ts'
export function groups(w: World) {
  const seen = new Set<number>()
  const clusters: number[][] = []
  for (const a of w.agents) {
    if (seen.has(a.id) || !a.partners.size) continue
    const group = [a.id]
    seen.add(a.id)
    for (const id of group) {
      for (const p of w.agents.find((b) => b.id === id)!.partners)
        if (!seen.has(p)) {
          group.push(p)
          seen.add(p)
        }
    }
    clusters.push(group)
  }
  return clusters.sort((a, b) => b.length - a.length)
}
export function sample(w: World) {
  const n = w.agents.length,
    g = groups(w)
  const stats: Record<string, number> = {
    Living: n,
    Dead: w.config.population - n,
    'Food plants': w.plants.length,
    'Food satisfaction': 0,
    Hydration: 0,
    Attacks: w.counts.attacks,
    'Safe zone violations': w.counts.violations,
    Starvation: w.counts.Starvation,
    Dehydration: w.counts.Dehydration,
    Injury: w.counts.Injury,
    'Successful cooperation': w.counts.cooperation,
    Groups: g.length,
    'Largest group': g[0]?.length ?? 0,
    'Mean group size': g.length ? g.flat().length / g.length : 0,
    'Food carried': 0,
    'Water carried': 0,
    'Without food': 0,
    'Without water': 0,
  }
  const distribution = {
    food: Array<number>(w.config.capacity + 1).fill(0),
    water: Array<number>(w.config.capacity + 1).fill(0),
  }
  for (const t of traits) stats[t] = 0
  for (const a of w.agents) {
    distribution.food[a.bag.food]++
    distribution.water[a.bag.water]++
    stats['Food satisfaction'] += (a.food * 100) / n
    stats.Hydration += (a.water * 100) / n
    stats['Food carried'] += a.bag.food
    stats['Water carried'] += a.bag.water
    stats['Without food'] += +!a.bag.food
    stats['Without water'] += +!a.bag.water
    for (const t of traits) stats[t] += (a.traits[t] * 100) / n
  }
  return { tick: w.tick, stats, distribution }
}
