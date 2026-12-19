import { createRoster } from './identity.ts'
import {
  type Agent,
  type World,
  type Config,
  type Personality,
  type Point,
  traits,
  random,
  liveRandom,
  defaults,
  dist,
  clamp,
  record,
} from './model.ts'

export type Geography = Pick<World, 'width' | 'height'>
export const bridges = [0.295, 0.747] as const
export const deckRadius = (w: Geography) => (w.height * 7.5) / 504
export function river(w: Geography, y: number) {
  const v = y / w.height
  return w.width * (0.76 + 0.056 * Math.sin(6.4 * v - 1.9) + 0.017 * Math.sin(15 * v + 0.7))
}
export const riverWidth = (w: Geography, y: number) =>
  w.width * (0.038 + 0.005 * Math.sin((19 * y) / w.height))
// The river's permanent course is public geography. Choose the bank on this side.
export function riverBank(w: Geography, p: Point): Point {
  const center = river(w, p.y)
  return { x: center + (p.x < center ? -1 : 1) * (riverWidth(w, p.y) + 3), y: p.y }
}
export const channel = (w: Geography, p: Point) => Math.abs(p.x - river(w, p.y)) < riverWidth(w, p.y)
export const crossing = (w: Geography, p: Point) =>
  bridges.find((v) => Math.abs(p.y - v * w.height) <= deckRadius(w))
export const walkable = (w: Geography, p: Point) => !channel(w, p) || crossing(w, p) !== undefined
export const atWater = (w: Geography, p: Point) =>
  walkable(w, p) && Math.abs(p.x - river(w, p.y)) < riverWidth(w, p.y) + 10
export const inSafe = (w: World, p: Point) => dist(p, w.safe) <= w.radius
export const bounded = (w: Geography, p: Point) => ({
  x: clamp(p.x, 12, w.width - 12),
  y: clamp(p.y, 18, w.height - 12),
})
export const forestEdge = (v: number) => 0.302 + 0.05 * Math.cos(v * 9) + 0.02 * Math.sin(v * 17)
export function grow(w: World) {
  if (w.plants.length >= w.config.maxPlants) return
  for (let i = 0; i < 35; i++) {
    const y = 22 + w.rng() * (w.height - 38)
    const x = 18 + w.rng() * (w.width - 36)
    if (x > w.width * forestEdge(y / w.height) && x < w.width * 0.91 && w.rng() > 0.065) continue
    const pt = { x, y }
    if (
      !inSafe(w, pt) &&
      walkable(w, pt) &&
      !atWater(w, pt) &&
      w.plants.every((p) => dist(pt, p) > Math.min(32, w.width * 0.021) - i * 0.45)
    ) {
      w.plants.push(pt)
      return
    }
  }
}
function spawn(w: World, id: number): Agent {
  const r = w.rng,
    c = w.config
  let pt: Point
  for (let i = 0; ; i++) {
    pt = { x: (0.042 + 0.916 * r()) * w.width, y: (0.07 + 0.84 * r()) * w.height }
    if (
      walkable(w, pt) &&
      !atWater(w, pt) &&
      (i > 150 ||
        (w.shelters.every((s) => dist(s, pt) > 55) &&
          w.plants.every((p) => dist(p, pt) > 25) &&
          w.agents.every((a) => dist(a, pt) > 54 - i * 0.3)))
    )
      break
  }
  const personality = Object.fromEntries(traits.map((t) => [t, r()])) as Personality
  return {
    ...pt,
    ...w.roster[id - 1],
    traits: personality,
    initial: { ...personality },
    reported: { ...personality },
    strength: r(),
    experience: r() * 0.12,
    speed: 26 + r() * 16,
    radius: c.perception * (0.8 + 0.4 * r()),
    health: 1,
    food: 0.5 + r() * 0.48,
    water: 0.52 + r() * 0.45,
    energy: 0.62 + r() * 0.38,
    fear: 0,
    discomfort: 0,
    bag: { food: +(r() < 0.38), water: +(r() < 0.4) },
    memory: [],
    foodAreas: [],
    relations: new Map(),
    partners: new Set(),
    plan: { action: 'Explore', score: 0, why: 'Orienting' },
    choices: [],
    until: 0,
    next: 0,
    recent: [],
    socialAfter: 0,
    fightAfter: 0,
    alarmUntil: 0,
    taboo: 0,
    moving: false,
    facing: r() < 0.5 ? 1 : -1,
    lastDecision: 0,
    reason: 'First observation',
  }
}
export function createWorld(options: Partial<Config> = {}): World {
  const config = { ...defaults, ...options }
  const width = config.width,
    height = width * 0.56,
    safe = { x: 0.489 * width, y: 0.48 * height },
    radius = width * 0.127
  const w: World = {
    config,
    rng: random(config.seed),
    width,
    height,
    safe,
    radius,
    tick: 0,
    roster: createRoster(config.seed, config.population),
    outcomes: Array.from({ length: config.population }, () => ({
      wins: 0,
      kills: 0,
      partneredTicks: 0,
    })),
    agents: [],
    plants: [],
    growth: 0,
    events: [],
    pulses: [],
    counts: { attacks: 0, cooperation: 0, violations: 0, Starvation: 0, Dehydration: 0, Injury: 0 },
    shelters: [
      [-0.48, -0.14],
      [0.18, -0.47],
      [0.45, 0.31],
    ].map(([x, y]) => ({ x: safe.x + x * radius, y: safe.y + y * radius })),
  }
  for (let i = 0; i < config.maxPlants * 3 && w.plants.length < config.maxPlants; i++) grow(w)
  for (let i = 1; i <= config.population; i++) w.agents.push(spawn(w, i))
  // The starting world is repeatable. Even the first decisions use fresh draws.
  w.rng = liveRandom()
  record(w, 'World', config.population + ' individuals entered the world')
  return w
}
