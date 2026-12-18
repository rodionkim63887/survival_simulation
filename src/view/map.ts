import { route } from '../sim/navigation.ts'
import { areaRadius, foodProspect } from '../sim/foraging.ts'
import { type Agent, type World, type Point, clamp, dist, tag, pos } from '../sim/model.ts'
import { river, riverBank } from '../sim/world.ts'
import { character, berry } from './art.ts'
import { MapCamera } from './camera.ts'
import { mapRuler, objectScale } from './scale.ts'
import { terrain } from './terrain.ts'

export const overlays = {
  'Zone labels': true,
  Names: true,
  'Individual IDs': false,
  'Cooperation links': false,
  'Perception radius': false,
  'Movement target': false,
  'Remembered places': false,
}
// Use light shades against the dark label, including at both extremes.
export function aggressionColor(aggression: number) {
  const level = clamp(aggression)
  const hue = level < 0.5 ? 140 - 190 * level : 90 * (1 - level)
  return `hsl(${hue} 100% 73%)`
}
export class MapView {
  canvas = document.querySelector<HTMLCanvasElement>('main > canvas')!
  ruler = document.querySelector<HTMLElement>('#ruler')!
  ctx = this.canvas.getContext('2d')!
  ground!: HTMLCanvasElement
  food = berry()
  sprites = new Map<number, HTMLCanvasElement[]>()
  camera!: MapCamera
  scale = 1
  world!: World
  hover?: number
  selected?: number
  follow = false
  leftInspector = false
  onPick: (a?: Agent) => void = () => {}
  previous = new Map<Agent, Point>()
  alpha = 1
  beforeStep() {
    this.previous.clear()
    for (const a of this.world.agents) this.previous.set(a, pos(a))
  }
  interpolate(p: Point) {
    const prev = this.previous.get(p as Agent)
    // Teleports such as safe-zone expulsion take effect immediately.
    return prev && this.alpha < 1 && dist(prev, p) < 15
      ? { x: prev.x + (p.x - prev.x) * this.alpha, y: prev.y + (p.y - prev.y) * this.alpha }
      : p
  }
  constructor() {
    const c = this.canvas
    let start: Point | undefined, last: Point | undefined
    let dragging = false
    const pointer = (e: MouseEvent) => ({
      x: e.clientX - c.getBoundingClientRect().left,
      y: e.clientY - c.getBoundingClientRect().top,
    })
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      dragging = false
      start = last = pointer(e)
    }
    c.onpointermove = (e) => {
      const p = pointer(e)
      if (start && last && (dragging || dist(p, start) > 4)) {
        dragging = true
        c.style.cursor = 'grabbing'
        this.follow = false
        const camera = this.camera
        camera.panTo(camera.x + p.x - last.x, camera.y + p.y - last.y)
        last = p
        this.draw()
      } else {
        const id = this.hit(p)?.id
        const { w, h, width, height } = this.camera
        c.style.cursor = id ? 'pointer' : width > w || height > h ? 'grab' : 'default'
        if (this.hover !== id) {
          this.hover = id
          this.draw()
        }
      }
    }
    c.onpointerup = (e) => {
      const p = pointer(e)
      if (dragging) c.style.cursor = 'grab'
      if (start && !dragging && dist(p, start) <= 4) this.onPick(this.hit(p))
      start = undefined
    }
    c.onpointercancel = () => {
      c.style.cursor = ''
      start = undefined
    }
    c.onpointerleave = () => {
      this.hover = undefined
      this.draw()
    }
    c.onwheel = (e) => {
      e.preventDefault()
      this.magnify(Math.exp(-e.deltaY * 0.002), pointer(e))
    }
    new ResizeObserver(() => this.resize()).observe(c)
  }
  set(w: World) {
    this.world = w
    this.previous.clear()
    this.selected = this.hover = undefined
    this.follow = false
    this.ground = terrain(w)
    this.camera = new MapCamera(
      w,
      Math.max(1, this.canvas.clientWidth),
      Math.max(1, this.canvas.clientHeight),
    )
    this.resize()
  }
  resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!this.camera || !clientWidth || !clientHeight) return
    this.camera.resize(clientWidth, clientHeight)
    const ratio = devicePixelRatio || 1
    this.canvas.width = clientWidth * ratio
    this.canvas.height = clientHeight * ratio
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.updateScale()
  }
  reset(fit = false) {
    this.follow = false
    this.camera.reset(fit)
    this.updateScale()
  }
  updateScale() {
    const { width, zoom, pixelsPerUnit } = this.camera
    this.scale = (width / 1290) * objectScale(this.world.width)
    const { units, length } = mapRuler(pixelsPerUnit)
    this.ruler.style.setProperty('--distance', length + 'px')
    this.ruler.textContent = units + ' units'
    document.querySelector('#zoom')!.textContent = Math.round(zoom * 100) + '%'
    this.draw()
  }
  magnify(factor: number, p?: Point) {
    this.camera.magnify(factor, p)
    this.updateScale()
  }
  screen(p: Point) {
    return this.camera.screen(this.interpolate(p))
  }
  hit(p: Point) {
    let closest: Agent | undefined,
      min = Math.max(14, this.scale * 16)
    for (const a of this.world.agents) {
      const at = this.screen(a)
      at.y -= 10 * this.scale
      const d = dist(p, at)
      if (d < min) {
        closest = a
        min = d
      }
    }
    return closest
  }
  sprite(id: number, frame = 0) {
    if (!this.sprites.has(id))
      this.sprites.set(
        id,
        [0, 1, 2].map((i) => character(id, i)),
      )
    return this.sprites.get(id)![frame]
  }
  draw() {
    if (!this.world) return
    const c = this.ctx,
      w = this.world,
      camera = this.camera,
      s = this.scale
    const chosen = w.agents.find((a) => a.id === this.selected)
    if (chosen && this.follow) {
      camera.focus(this.interpolate(chosen), {
        x: (camera.w + (camera.w > 610 ? (this.leftInspector ? 350 : -350) : 0)) / 2,
        y: camera.h * (camera.w > 610 ? 0.5 : 0.25),
      })
    }
    c.imageSmoothingEnabled = false
    c.fillStyle = '#17202c'
    c.fillRect(0, 0, camera.w, camera.h)
    c.drawImage(this.ground, camera.x, camera.y, camera.width, camera.height)
    const ellipse = (p: Point, x: number, y: number, color: string, stroke = false) => {
      c.beginPath()
      c.ellipse(p.x, p.y, x, y, 0, 0, Math.PI * 2)
      if (stroke) {
        c.strokeStyle = color
        c.lineWidth = 2
        c.stroke()
      } else {
        c.fillStyle = color
        c.fill()
      }
    }
    const line = (p: Point, q: Point, color: string, width = 2) => {
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(q.x, q.y)
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    }
    for (const p of w.plants) {
      const { x, y } = this.screen(p)
      ellipse({ x, y }, 10 * s, 4 * s, '#1f482d50')
      c.drawImage(
        this.food,
        Math.round(x - 11 * s),
        Math.round(y - 17 * s),
        Math.round(22 * s),
        Math.round(21 * s),
      )
    }
    for (const a of w.agents) {
      const selected = a === chosen
      const p = this.screen(a)
      if (overlays['Cooperation links'] || selected)
        for (const id of a.partners) {
          const b = w.agents.find((b) => b.id === id)
          if (b) line(p, this.screen(b), '#13587bcd', 2.5)
        }
      if (chosen && !selected) continue
      c.setLineDash([5, 4])
      if (overlays['Perception radius']) {
        const radius = a.radius * camera.pixelsPerUnit
        ellipse(p, radius, radius, chosen ? '#c9f6ff1c' : '#c9f6ff06')
        ellipse(p, radius, radius, '#e9fcffbc', true)
      }
      if (overlays['Movement target'] && a.plan.target) {
        let q = p
        for (const waypoint of route(w, a, a.plan.target)) {
          const next = this.screen(waypoint)
          line(q, next, '#fdf8df')
          q = next
        }
        ellipse(q, 4, 4, '#223240', true)
      }
      c.setLineDash([])
      if (overlays['Remembered places'] && selected) {
        ellipse(this.screen(riverBank(w, a)), 6, 6, '#006bc0', true)
        const radius = areaRadius * camera.pixelsPerUnit
        c.setLineDash([6, 5])
        for (const area of a.foodAreas) {
          const prospect = foodProspect(area, w.tick)
          const center = this.screen(area)
          ellipse(center, radius, radius, 'rgba(255,197,32,' + 0.24 * prospect + ')')
          ellipse(center, radius, radius, 'rgba(255,226,114,' + (0.3 + 0.7 * prospect) + ')', true)
        }
        c.setLineDash([])
      }
      if (overlays['Remembered places'])
        for (const m of a.memory)
          if (m.kind !== 'visited') {
            ellipse(
              this.screen(m),
              6,
              6,
              { danger: '#f83e39', food: '#ffbd23', water: '#006bc0', shelter: '#ffffff' }[m.kind],
              true,
            )
          }
    }
    if (overlays['Zone labels']) {
      const zones = [
        ['forest', 0.231, 0.384],
        ['safe', 0.489, 0.19],
        ['river', river(w, w.height * 0.5) / w.width, 0.5],
      ] as const
      for (const [id, x, y] of zones) {
        const el = document.getElementById(id)!
        const at = camera.screen({ x: x * w.width, y: y * w.height })
        const over = w.agents.some((a) => {
          const p = this.screen(a)
          return Math.abs(p.x - at.x) < 48 + 12 * s && Math.abs(p.y - at.y - 14 * s) < 13 + 12 * s
        })
        el.style.opacity = over ? '.3' : '1'
        el.style.transform =
          'translate(-50%,-50%) translate(' + Math.round(at.x) + 'px,' + Math.round(at.y) + 'px)'
      }
    }
    document.querySelector<HTMLElement>('#zones')!.hidden = !overlays['Zone labels']
    const visible = [...w.agents]
      .sort((a, b) => a.y - b.y)
      .map((a) => ({ a, ...this.screen(a), highlight: a === chosen || a.id === this.hover }))
      .filter(
        ({ x, y }) => x >= -15 * s && x <= camera.w + 15 * s && y >= -3 * s && y <= camera.h + 32 * s,
      )
    for (const { a, x, y, highlight } of visible) {
      ellipse({ x, y }, 12 * s, 4.5 * s, '#23391e61')
      if (highlight) {
        ellipse({ x, y }, 16 * s, 7 * s, '#fffad5', true)
        ellipse({ x, y }, 14 * s, 5 * s, '#2f543c99', true)
      }
      const frame = a.moving ? [0, 1, 0, 2][(Math.floor(w.tick / 2) + a.id) % 4] : 0
      c.save()
      c.translate(Math.round(x), Math.round(y))
      c.scale(a.facing, 1)
      c.drawImage(
        this.sprite(a.id, frame),
        -Math.round(15 * s),
        -Math.round(32 * s),
        Math.round(30 * s),
        Math.round(35 * s),
      )
      c.restore()
    }
    c.font = '800 11px "Nunito Sans Variable",sans-serif'
    c.textAlign = 'center'
    const labels: { x: number; top: number; width: number }[] = []
    for (const { a, x, y, highlight } of visible.sort(
      (a, b) => Number(b.highlight) - Number(a.highlight),
    )) {
      if (highlight || overlays.Names || overlays['Individual IDs'] || a.plan.action === 'Rest') {
        const txt =
          [
            highlight || overlays.Names ? a.name : '',
            highlight || overlays['Individual IDs'] ? tag(a.id) : '',
          ]
            .filter(Boolean)
            .join(' ') || 'zZ'
        c.fillStyle = '#1a2434ef'
        c.beginPath()
        const width = Math.ceil(c.measureText(txt).width) + 12
        const cx = clamp(x, width / 2, camera.w - width / 2)
        const above = y - 32 * s - 17
        const below = y + 6 * s
        const top =
          [above, below, above - 17, below + 17].find(
            (t) =>
              t >= 0 &&
              t + 16 <= camera.h &&
              !labels.some(
                (l) => Math.abs(l.top - t) < 17 && Math.abs(l.x - cx) < (width + l.width) / 2 + 1,
              ) &&
              !visible.some(
                (p) =>
                  p.a !== a &&
                  Math.abs(p.x - cx) < width / 2 + 10 * s &&
                  t < p.y + 3 * s &&
                  t + 16 > p.y - 30 * s,
              ),
          ) ?? clamp(above, 0, camera.h - 16)
        labels.push({ x: cx, top, width })
        c.roundRect(cx - width / 2, top, width, 16, 5)
        c.fill()
        c.fillStyle = highlight || overlays.Names ? aggressionColor(a.traits.aggression) : 'white'
        c.fillText(txt, cx, top + 12)
      }
    }
    for (const p of w.pulses) {
      const a = this.screen(p.a),
        b = this.screen(p.b),
        age = w.tick - p.tick
      const bad = p.kind === 'Combat' || p.kind === 'Theft'
      const color = bad ? '#ff573c' : p.negative ? '#ffce75' : '#67fdd4'
      c.globalAlpha = clamp(1.6 - age / 9)
      line(a, b, '#1a2738a1', 5)
      line(a, b, color, 3)
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2 - 30 * s - age * 1.3
      ellipse({ x, y }, 10, 10, '#1a2738')
      c.fillStyle = color
      c.textAlign = 'center'
      c.font = 'bold 14px sans-serif'
      c.fillText(bad ? '⚔' : p.negative ? '×' : p.kind === 'Sharing' ? '+' : '♥', x, y + 5)
      c.globalAlpha = 1
    }
  }
}
