import { clamp, dist, type Point } from './model.ts'
import {
  type Geography,
  bounded,
  bridges,
  channel,
  crossing,
  deckRadius,
  river,
  riverBank,
  riverWidth,
  walkable,
} from './world.ts'

const side = (w: Geography, p: Point) => (p.x < river(w, p.y) ? -1 : 1)
export function dryTarget(w: Geography, p: Point): Point {
  const q = bounded(w, p)
  return walkable(w, q) ? q : riverBank(w, q)
}

// Choose a crossing by total approach, deck and exit distance. Once on a
// bridge, continue to the requested bank even after passing the midline.
export function route(w: Geography, from: Point, to: Point): Point[] {
  const a = side(w, from),
    b = side(w, to)
  const start = channel(w, from) ? crossing(w, from) : undefined
  const end = channel(w, to) ? crossing(w, to) : undefined
  if (start !== undefined && end === start) return [to]
  if (start === undefined && end === undefined && a === b) return [to]
  const edge = (v: number, direction: number) => {
    const y = v * w.height
    return { x: river(w, y) + direction * (riverWidth(w, y) + 4), y }
  }
  if (start !== undefined) {
    const exit = edge(start, b)
    return [exit, ...route(w, exit, to)]
  }
  if (end !== undefined) return crossing(w, from) === end ? [to] : [edge(end, a), to]
  let best: Point[] = [],
    cost = Infinity
  for (const v of bridges) {
    const entry = edge(v, a),
      exit = edge(v, b)
    const length = dist(from, entry) + dist(entry, exit) + dist(exit, to)
    if (length < cost) {
      best = crossing(w, from) === v ? [exit, to] : [entry, exit, to]
      cost = length
    }
  }
  return best
}

export function travelDistance(w: Geography, from: Point, to: Point) {
  let cost = 0
  for (const q of route(w, from, to)) {
    cost += dist(from, q)
    from = q
  }
  return cost
}

// Small displacements, including collision separation, may slide along a
// shoreline or a railing but may never snap to the opposite side.
export function constrain(w: Geography, from: Point, proposed: Point): Point {
  const q = bounded(w, proposed)
  if (walkable(w, q)) return q
  const v = crossing(w, from)
  if (v !== undefined && channel(w, from)) {
    const y = v * w.height,
      radius = deckRadius(w) - 0.001
    return { x: q.x, y: clamp(q.y, y - radius, y + radius) }
  }
  return { x: river(w, q.y) + side(w, from) * (riverWidth(w, q.y) + 0.001), y: q.y }
}

export function advance(w: Geography, from: Point, goal: Point, pace: number) {
  const target = route(w, from, goal)[0]
  const factor = Math.min(1, pace / (dist(from, target) || 1))
  const q = { x: from.x + (target.x - from.x) * factor, y: from.y + (target.y - from.y) * factor }
  const sameBank = !channel(w, from) && !channel(w, target) && side(w, from) === side(w, target)
  if (!channel(w, q) || (!sameBank && walkable(w, q))) return q
  // A bend can block a straight line between points on the same bank.
  // Move along the curve toward the waypoint's latitude instead.
  if (!sameBank) return constrain(w, from, q)
  const dy = clamp(target.y - from.y, -pace * 0.5, pace * 0.5)
  const y = from.y + dy,
    direction = side(w, from)
  const x = river(w, y) + direction * (riverWidth(w, y) + 0.001)
  const dx = Math.sqrt(pace * pace - dy * dy)
  return { x: clamp(x, from.x - dx, from.x + dx), y }
}
