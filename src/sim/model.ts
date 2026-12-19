export const DT = 0.1
export const serving = 0.49
export const alarmDuration = 26
export const supportRange = 68
export const scarcity = { maxPlants: 30, regrowth: 0.3, capacity: 2 }
export const defaults = {
  seed: 48291,
  population: 50,
  width: 1500,
  maxPlants: 68,
  regrowth: 0.8,
  hunger: 0.006,
  thirst: 0.008,
  fatigue: 0.004,
  capacity: 3,
  perception: 175,
  damage: 0.23,
  combatNoise: 0.18,
  learning: 1,
  punishment: 0.58,
  expulsion: 60,
  decisionTicks: 8,
}
export type Config = typeof defaults
export const traits = [
  'curiosity',
  'aggression',
  'carefulness',
  'sociability',
  'generosity',
  'loyalty',
  'adaptability',
] as const
export type Trait = (typeof traits)[number]
export type Personality = Record<Trait, number>
export type Point = { x: number; y: number }
export type Resource = 'food' | 'water'
export type Place = Resource | 'shelter' | 'danger' | 'visited'
export type Memory = Point & { kind: Place; tick: number; confidence: number; source?: number }
export type FoodArea = Point & {
  richness: number
  tick: number
  checked?: number
  source?: number
}
export type Evidence = { tick: number; value: number }
export type Relation = Point & {
  id: number
  trust: number
  affinity: number
  familiarity: number
  fear: number
  seen: number
  updated: number
  last: string
  source?: number
  conflicts: number
  helped: number
  refused: number
  foodNeed?: number
  witnessed?: Evidence
  warning?: Evidence & { source: number }
}
export type Action =
  | 'Explore'
  | 'Search for food'
  | 'Search for water'
  | 'Collect'
  | 'Consume'
  | 'Rest'
  | 'Seek shelter'
  | 'Avoid danger'
  | 'Flee'
  | 'Approach'
  | 'Share information'
  | 'Share resources'
  | 'Request resources'
  | 'Cooperate'
  | 'Forage together'
  | 'Regroup'
  | 'Attack'
  | 'Defend'
  | 'Rob'
  | 'Leave partnership'
export type Plan = {
  scouting?: boolean
  fulfilled?: boolean
  breakdown?: string
  action: Action
  score: number
  why: string
  target?: Point
  other?: number
  item?: Resource
}
export type Cause = 'Starvation' | 'Dehydration' | 'Injury'
export type Category =
  'World' | 'Combat' | 'Death' | 'Sharing' | 'Social' | 'Theft' | 'Violation' | 'Learning'
export type Event = { tick: number; category: Category; text: string; ids: number[]; cause?: Cause }
export type Identity = { id: number; name: string; sex: 'Female' | 'Male' }
export type Outcome = {
  wins: number
  kills: number
  partneredTicks: number
  fatalRole?: 'Aggressor' | 'Defender'
  death?: { tick: number; cause: Cause; aggression: number }
}
export type Agent = Point &
  Identity & {
    traits: Personality
    initial: Personality
    reported: Personality
    strength: number
    experience: number
    speed: number
    radius: number
    health: number
    food: number
    water: number
    energy: number
    fear: number
    victimization?: Evidence
    discomfort: number
    bag: Record<Resource, number>
    memory: Memory[]
    foodAreas: FoodArea[]
    relations: Map<number, Relation>
    partners: Set<number>
    plan: Plan
    choices: Plan[]
    until: number
    next: number
    recent: Event[]
    socialAfter: number
    fightAfter: number
    attackedBy?: number
    alarmUntil: number
    taboo: number
    moving: boolean
    facing: number
    cause?: Cause
    lastDecision: number
    reason: string
  }
export type Pulse = { a: Point; b: Point; kind: Category; tick: number; negative: boolean }
export type World = {
  config: Config
  rng: () => number
  tick: number
  width: number
  height: number
  safe: Point
  radius: number
  roster: Identity[]
  outcomes: Outcome[]
  agents: Agent[]
  plants: Point[]
  shelters: Point[]
  growth: number
  events: Event[]
  pulses: Pulse[]
  counts: {
    attacks: number
    cooperation: number
    violations: number
    Starvation: number
    Dehydration: number
    Injury: number
  }
}
export const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x))
export const partnerSpacing = (a: Agent) => clamp(a.radius * 0.29, 29, 58)
export const walkingSpeed = (a: Agent) => a.speed * (0.51 + 0.32 * a.energy + 0.17 * a.health)
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const pos = ({ x, y }: Point): Point => ({ x, y })
export const tag = (id: number) => '#' + String(id).padStart(2, '0')
export const label = (w: World, id: number) => w.roster[id - 1].name + ' ' + tag(id)
export const withNames = (w: World, text: string) =>
  text.replace(/#(\d+)/g, (_, id) => label(w, Number(id)))

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Refill from the host throughout the run, amortizing the cost of Web Crypto
// across the many draws used to evaluate a single character's options.
export function liveRandom() {
  const values = new Uint32Array(128)
  let next = values.length
  return () => {
    if (next === values.length) {
      crypto.getRandomValues(values)
      next = 0
    }
    return values[next++] / 4294967296
  }
}

export function record(w: World, category: Category, text: string, ...people: Agent[]) {
  const event: Event = { tick: w.tick, category, text: withNames(w, text), ids: people.map((a) => a.id) }
  if (category === 'Death') event.cause = people[0].cause
  w.events.push(event)
  for (const a of people) {
    a.recent.unshift(event)
    if (a.recent.length > 40) a.recent.pop()
  }
  if (people.length === 2 && dist(people[0], people[1]) < 90)
    w.pulses.push({
      a: pos(people[0]),
      b: pos(people[1]),
      kind: category,
      tick: w.tick,
      negative: category === 'Social' && (text.includes(' declined ') || text.includes(' left ')),
    })
}
export function learn(w: World, a: Agent, t: Trait, amount: number) {
  const old = a.traits[t]
  const delta = amount * w.config.learning * (0.08 + a.traits.adaptability) * (w.rng() * 1.4 - 0.2)
  a.traits[t] = clamp(old + clamp(delta, -0.025, 0.025) * (delta > 0 ? 1 - old : old))
  const change = a.traits[t] - a.reported[t]
  if (Math.abs(change) >= 0.05) {
    record(
      w,
      'Learning',
      tag(a.id) +
        ' ' +
        t +
        ' ' +
        (change > 0 ? 'rose' : 'fell') +
        ' to ' +
        Math.round(a.traits[t] * 100) +
        '%',
      a,
    )
    a.reported[t] = a.traits[t]
  }
}
