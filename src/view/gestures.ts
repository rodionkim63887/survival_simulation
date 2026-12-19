import { dist, type Point } from '../sim/model.ts'

const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

// A contact can be a tap only if it was the sole pointer for the entire gesture.
export class MapGestures {
  private contacts = new Map<number, Point>()
  private origin?: Point
  private canTap = false

  down(id: number, p: Point) {
    this.contacts.set(id, p)
    this.canTap = this.contacts.size === 1
    this.origin = this.canTap ? p : undefined
  }

  move(id: number, p: Point) {
    if (!this.contacts.has(id)) {
      if (!this.contacts.size) return { kind: 'hover' } as const
      return
    }
    const [a, b] = this.contacts.values()
    if (b) {
      this.contacts.set(id, p)
      const [c, d] = this.contacts.values()
      if (a === c && b === d) return
      // Limit sensitivity when fingers meet or cross.
      const factor = Math.max(8, dist(c, d)) / Math.max(8, dist(a, b))
      return { kind: 'pinch', from: midpoint(a, b), to: midpoint(c, d), factor } as const
    }
    if (this.origin && dist(this.origin, p) <= 5) return
    this.origin = undefined
    this.canTap = false
    this.contacts.set(id, p)
    return { kind: 'pan', dx: p.x - a.x, dy: p.y - a.y } as const
  }

  end(id: number, p?: Point) {
    if (!this.contacts.delete(id)) return false
    const tap = !!(this.canTap && p && this.origin && dist(this.origin, p) <= 5)
    this.canTap = false
    // Start a fresh drag threshold so lifting one finger after a pinch won't break follow.
    this.origin = this.contacts.size === 1 ? this.contacts.values().next().value : undefined
    return tap
  }
}
