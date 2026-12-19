import { clamp, type Point } from '../sim/model.ts'
import type { Geography } from '../sim/world.ts'

// 100% covers the viewport. Fit world can go lower to reveal both edges.
export class MapCamera {
  world: Geography
  w: number
  h: number
  x = 0
  y = 0
  zoom = 1
  pixelsPerUnit = 1
  private fitting = false

  constructor(world: Geography, width: number, height: number) {
    this.world = world
    this.w = width
    this.h = height
    this.reset()
  }

  get width() {
    return this.world.width * this.pixelsPerUnit
  }
  get height() {
    return this.world.height * this.pixelsPerUnit
  }
  get center() {
    return { x: this.w / 2, y: this.h / 2 }
  }

  screen(p: Point) {
    return { x: this.x + p.x * this.pixelsPerUnit, y: this.y + p.y * this.pixelsPerUnit }
  }

  private unproject(p: Point) {
    return { x: (p.x - this.x) / this.pixelsPerUnit, y: (p.y - this.y) / this.pixelsPerUnit }
  }

  panTo(x: number, y: number) {
    const dx = this.w - this.width,
      dy = this.h - this.height
    this.x = dx >= 0 ? dx / 2 : clamp(x, dx, 0)
    this.y = dy >= 0 ? dy / 2 : clamp(y, dy, 0)
  }

  focus(point: Point, at = this.center) {
    this.panTo(at.x - point.x * this.pixelsPerUnit, at.y - point.y * this.pixelsPerUnit)
  }

  private scale(zoom: number) {
    const horizontal = this.w / this.world.width,
      vertical = this.h / this.world.height
    const cover = Math.max(horizontal, vertical),
      fit = Math.min(horizontal, vertical)
    this.zoom = clamp(zoom, fit / cover, 4)
    this.pixelsPerUnit = this.zoom * cover
  }

  reset(fit = false) {
    this.fitting = fit
    this.scale(fit ? 0 : 1)
    this.focus({ x: this.world.width / 2, y: this.world.height / 2 })
  }

  resize(width: number, height: number) {
    const focus = this.unproject(this.center)
    this.w = width
    this.h = height
    if (this.fitting) return this.reset(true)
    this.scale(this.zoom)
    this.focus(focus)
  }

  magnify(factor: number, anchor = this.center, destination = anchor) {
    const focus = this.unproject(anchor)
    this.fitting = false
    this.scale(this.zoom * factor)
    this.focus(focus, destination)
  }
}
