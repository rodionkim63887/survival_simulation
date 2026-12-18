import type { Agent, Identity, Point } from '../../sim/model.ts'

// Add each new design to its pool once. Namesakes get first choice, and
// everyone else cycles through the same pool by stable roster ID.
const modelsBySex = {
  Female: ['Yumi', 'Saori', 'Maki', 'Akane'],
  Male: ['Tatsuya', 'Ryota', 'Daisuke', 'Kazuki'],
} as const satisfies Record<Identity['sex'], readonly string[]>

export type Model = (typeof modelsBySex)[Identity['sex']][number] | 'Traveler'
export const weapons = {
  Yumi: 'Rapier',
  Saori: 'Broadsword',
  Maki: 'Dagger',
  Akane: 'Twin daggers',
  Tatsuya: 'Heavy broadsword',
  Ryota: 'Wooden club',
  Daisuke: 'Spear',
  Kazuki: 'Quarterstaff',
  Traveler: 'Unarmed',
} as const satisfies Record<Model, string>

export function isReclining(model: Model) {
  return model === 'Tatsuya' || model === 'Maki' || model === 'Akane'
}

export function modelFor(a: Identity): Model {
  const models: readonly Model[] = modelsBySex[a.sex]
  if (!models.length) return 'Traveler'
  return models.find((name) => name === a.name) ?? models[(a.id - 1) % models.length]
}

export type Braids = 'forward' | 'back'

// Keep Saori's reference look. Alternate the two cuts among villagers
// sharing her model, independently of the color and simulation draws.
export function castBraids(roster: Identity[]) {
  const styles = new Map<number, Braids>()
  let next: Braids = 'back'
  for (const a of roster) {
    if (modelFor(a) !== 'Saori') continue
    styles.set(a.id, a.name === 'Saori' ? 'forward' : next)
    if (a.name !== 'Saori') next = next === 'back' ? 'forward' : 'back'
  }
  return styles
}

// Positive angles turn from screen-down towards screen-right.
export type Facing = 0 | 1 | 2 | 3 | 4 | -3 | -2 | -1
export function direction(dx: number, dy: number, last: Facing = 0): Facing {
  if (Math.hypot(dx, dy) < 0.1) return last
  const sector = Math.round((Math.atan2(dx, dy) * 4) / Math.PI)
  return (sector === -4 ? 4 : sector || 0) as Facing
}
export type Clip =
  | 'idle'
  | 'walk'
  | 'run'
  | 'rest'
  | 'attack'
  | 'guard'
  | 'hit'
  | 'gather'
  | 'fill'
  | 'eat'
  | 'drink'
  | 'offer'
export type Pose = { facing: Facing; clip: Clip; frame: number }
export const standing: Pose = { facing: 0, clip: 'idle', frame: 0 }

function exchangeAt(a: Agent, tick: number) {
  return a.recent.find((e) => e.category === 'Combat' && e.ids.length === 2 && tick - e.tick < 8)
}
export function poseFor(a: Agent, tick: number, facing: Facing, still = false): Pose {
  const { action, item } = a.plan
  const time = tick + a.id * 3
  const pose = (clip: Clip, frame: number): Pose => ({
    clip,
    facing,
    frame: still ? (clip === 'attack' ? 2 : 0) : frame,
  })
  // Exchanges resolve in one tick. Hold the visual reaction through the next decision.
  const exchange = exchangeAt(a, tick)
  if (exchange) {
    const frame = Math.floor((tick - exchange.tick) / 2)
    return exchange.ids[0] === a.id
      ? pose('attack', frame)
      : pose(frame < 2 ? 'guard' : 'hit', frame % 2)
  }
  if (action === 'Rest') return pose('rest', Math.floor(time / 9) % 2)
  if (action === 'Collect')
    return pose(item === 'water' ? 'fill' : 'gather', Number(tick - a.lastDecision >= 2))
  if (action === 'Consume')
    return pose(item === 'water' ? 'drink' : 'eat', Number(tick - a.lastDecision >= 2))
  if (a.moving) return action === 'Flee' ? pose('run', time % 4) : pose('walk', Math.floor(time / 2) % 4)
  if (action === 'Defend') return pose('guard', Math.floor(time / 3) % 2)
  if (action === 'Share resources' || action === 'Cooperate' || action === 'Share information')
    return pose('offer', Math.floor(time / 3) % 2)
  return pose('idle', Math.floor(time / 8) % 2)
}

// Track actual travel (including bridge detours) even on ticks skipped by the renderer.
export class Motion {
  private facing = new Map<number, Facing>()
  update(agents: Agent[], before: Map<Agent, Point>, tick: number) {
    for (const a of agents) {
      const prev = before.get(a)
      const fight = exchangeAt(a, tick)
      if (fight && fight.tick !== tick) continue
      const other = fight?.ids.find((id) => id !== a.id)
      const target = other ? agents.find((b) => b.id === other) : undefined
      const current = this.facing.get(a.id)
      if (target) this.facing.set(a.id, direction(target.x - a.x, target.y - a.y, current))
      else if (prev && a.moving) this.facing.set(a.id, direction(a.x - prev.x, a.y - prev.y, current))
      else if (!a.moving && a.plan.other && a.plan.target)
        this.facing.set(a.id, direction(a.plan.target.x - a.x, a.plan.target.y - a.y, current))
    }
  }
  pose(a: Agent, tick: number, still = false) {
    return poseFor(a, tick, this.facing.get(a.id) ?? 0, still)
  }
}
