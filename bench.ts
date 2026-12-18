import { initialize, step } from './src/sim/engine.ts'
import { createWorld, river } from './src/sim/world.ts'
import { groups } from './src/sim/stats.ts'
import { scarcity } from './src/sim/model.ts'
const args = process.argv.slice(2).filter((arg) => arg !== '--scarcity')
const seed = Number(args[0] ?? 48291)
const ticks = Number(args[1] ?? 8000)
if (!Number.isInteger(seed) || !Number.isSafeInteger(ticks) || ticks <= 0)
  throw new Error('Expected an integer seed and a positive tick count')
const world = initialize(createWorld({ seed, ...(process.argv.includes('--scarcity') ? scarcity : {}) }))
const actions = new Set<string>()
let samples = 0,
  west = 0,
  northwest = 0,
  eastBank = 0
const percent = (n: number) => (samples ? ((100 * n) / samples).toFixed(1) + '%' : '–')
const start = performance.now()
for (let i = 1; i <= ticks && world.agents.length; i++) {
  step(world)
  for (const a of world.agents) actions.add(a.plan.action)
  // Allow five simulation minutes for the initial population to disperse.
  if (i > 3000 && i % 10 === 0) {
    for (const a of world.agents) {
      samples++
      if (a.x < world.width * 0.25) {
        west++
        if (a.y < world.height * 0.33) northwest++
      }
      if (a.x > river(world, a.y)) eastBank++
    }
  }
}
console.log({
  seed,
  ticks: world.tick,
  elapsedMs: Math.round(performance.now() - start),
  living: world.agents.length,
  food: world.plants.length,
  occupancyAfterFiveMinutes: {
    westQuarter: percent(west),
    northwest: percent(northwest),
    eastOfRiver: percent(eastBank),
  },
  groupSizes: groups(world).map((g) => g.length),
  ...world.counts,
  actionsObserved: [...actions].sort(),
})
