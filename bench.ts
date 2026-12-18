import { initialize, step } from './src/sim/engine.ts'
import { createWorld } from './src/sim/world.ts'
import { groups } from './src/sim/stats.ts'
const seed = Number(process.argv[2] ?? 48291)
const ticks = Number(process.argv[3] ?? 8000)
if (!Number.isInteger(seed) || !Number.isSafeInteger(ticks) || ticks <= 0)
  throw new Error('Expected an integer seed and a positive tick count')
const world = initialize(createWorld({ seed }))
const actions = new Set<string>()
const start = performance.now()
for (let i = 1; i <= ticks && world.agents.length; i++) {
  step(world)
  for (const a of world.agents) actions.add(a.plan.action)
}
console.log({
  seed,
  ticks: world.tick,
  elapsedMs: Math.round(performance.now() - start),
  living: world.agents.length,
  food: world.plants.length,
  groupSizes: groups(world).map((g) => g.length),
  ...world.counts,
  actionsObserved: [...actions].sort(),
})
