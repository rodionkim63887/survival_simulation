import { castColors, type Palette } from './characters/palette.ts'
import { drawSleep, sleepTrail } from './characters/sleep.ts'
import { route } from '../sim/navigation.ts'
import { areaRadius, foodProspect } from '../sim/foraging.ts'
import { type Agent, type World, type Point, clamp, dist, tag, pos } from '../sim/model.ts'
import { river, riverBank } from '../sim/world.ts'
import { character, surface, berry } from './art.ts'
import { body, cell } from './characters/body.ts'
import { artFor } from './characters/atlas.ts'
import {
  Motion,
  castBraids,
  isReclining,
  modelFor,
  standing,
  type Braids,
  type Pose,
} from './characters/motion.ts'
import { MapGestures } from './gestures.ts'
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
  sprites = new Map<string, HTMLCanvasElement>()
  colors = new Map<number, Palette>()
  braids = new Map<number, Braids>()
  motion = new Motion()
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  camera!: MapCamera
  scale = 1
  world!: World
  hover?: number
  selected?: number
  compact = false
  private tracking = false
  private hud = document.querySelector<HTMLElement>('#hud')!
  private overview = document.querySelector<HTMLElement>('.overview')!
  get follow() {
    return this.tracking
  }
  set follow(on: boolean) {
    if (on === this.tracking) return
    this.tracking = on
    this.ruler.hidden = on
    const button = document.querySelector('#follow')!
    button.classList.toggle('active', on)
    button.setAttribute('aria-pressed', String(on))
    if (!on) this.camera.panTo(this.camera.x, this.camera.y)
  }
  onPick: (a?: Agent) => void = () => {}
  previous = new Map<Agent, Point>()
  alpha = 1
  beforeStep() {
    this.previous.clear()
    for (const a of this.world.agents) this.previous.set(a, pos(a))
  }
  afterStep() {
    this.motion.update(this.world.agents, this.previous, this.world.tick)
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
    const gestures = new MapGestures()
    const pointer = (e: MouseEvent) => {
      const rect = c.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    c.onpointerdown = (e) => {
      if (e.button !== 0) return
      c.setPointerCapture(e.pointerId)
      gestures.down(e.pointerId, pointer(e))
    }
    c.onpointermove = (e) => {
      const p = pointer(e)
      const gesture = gestures.move(e.pointerId, p)
      if (!gesture) return
      const camera = this.camera
      if (gesture.kind === 'pinch') {
        camera.magnify(gesture.factor, gesture.from, gesture.to)
        this.updateScale()
      } else if (gesture.kind === 'pan') {
        c.style.cursor = 'grabbing'
        this.follow = false
        camera.panTo(camera.x + gesture.dx, camera.y + gesture.dy)
        this.draw()
      } else {
        const id = this.hit(p)?.id
        c.style.cursor = id
          ? 'pointer'
          : camera.width > camera.w || camera.height > camera.h
            ? 'grab'
            : 'default'
        if (this.hover !== id) {
          this.hover = id
          this.draw()
        }
      }
    }
    c.onpointerup = (e) => {
      const p = pointer(e)
      c.style.cursor = ''
      if (gestures.end(e.pointerId, p)) this.onPick(this.hit(p))
    }
    c.onpointercancel = c.onlostpointercapture = (e) => {
      c.style.cursor = ''
      gestures.end(e.pointerId)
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
    new ResizeObserver(() => this.draw()).observe(this.hud)
  }
  set(w: World) {
    this.world = w
    this.colors = castColors(w.config.seed, w.roster)
    this.braids = castBraids(w.roster)
    this.motion = new Motion()
    this.sprites.clear()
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
    const { width, pixelsPerUnit } = this.camera
    this.scale = (width / 1290) * objectScale(this.world.width)
    const { units, length } = mapRuler(pixelsPerUnit)
    this.ruler.style.setProperty('--distance', length + 'px')
    this.ruler.textContent = units + ' units'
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
      min = Math.max(14, this.scale * 12)
    for (const a of this.world.agents) {
      const at = this.screen(a)
      const model = modelFor(a)
      const rest = this.motion.pose(a, this.world.tick).clip === 'rest'
      const reclining = rest && isReclining(model)
      at.y -= (reclining ? 12 : model === 'Traveler' || rest ? 15 : 20) * this.scale
      const d = Math.hypot(
        (p.x - at.x) * (reclining ? 0.65 : 1),
        (p.y - at.y) * (reclining ? 0.9 : 0.55),
      )
      if (d < min) {
        closest = a
        min = d
      }
    }
    return closest
  }
  // Cache actual frames. Characters with the same design share one set.
  sprite(id: number, pose: Pose = standing) {
    const model = modelFor(this.world.roster[id - 1])
    const oldFrame = pose.clip === 'walk' || pose.clip === 'run' ? [0, 1, 0, 2][pose.frame] : 0
    const colors = this.colors.get(id)
    const braids = this.braids.get(id)
    const art = artFor(model, braids)
    const key =
      art && colors
        ? [model, braids, colors.hair, colors.dress, pose.facing, pose.clip, pose.frame].join('/')
        : [id, oldFrame].join('/')
    const cached = this.sprites.get(key)
    if (cached) return cached
    let image
    if (model !== 'Traveler' && art && colors) {
      const sheet = pose.clip === 'rest' ? art.rest(colors) : art.poses(colors, pose)
      const ctx = surface(cell.width, cell.height)
      body(ctx, sheet, model, pose)
      image = ctx.canvas
    } else image = character(id, oldFrame)
    if (this.sprites.size >= 256) this.sprites.delete(this.sprites.keys().next().value!)
    this.sprites.set(key, image)
    return image
  }
  draw() {
    if (!this.world) return
    const c = this.ctx,
      w = this.world,
      camera = this.camera,
      s = this.scale
    const chosen = w.agents.find((a) => a.id === this.selected)
    if (chosen && this.follow) {
      // Tracking may reveal a margin so even a character at the world edge stays
      // clear of the inspector. Free navigation restores normal map bounds.
      const p = this.interpolate(chosen)
      const hud = this.hud
      const center = hud.clientWidth / 2
      // Leave half a nameplate between the tracked character and the overview.
      const x = this.compact
        ? center
        : Math.max(center, this.overview.offsetLeft + this.overview.offsetWidth + 52)
      camera.x = hud.offsetLeft + x - p.x * camera.pixelsPerUnit
      camera.y =
        hud.offsetTop +
        hud.clientHeight / 2 +
        Math.min(20 * s, hud.clientHeight * 0.2) -
        p.y * camera.pixelsPerUnit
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
          return Math.abs(p.x - at.x) < 48 + 12 * s && Math.abs(p.y - at.y - 20 * s) < 13 + 12 * s
        })
        el.style.opacity = over ? '.3' : '1'
        el.style.transform =
          'translate(-50%,-50%) translate(' + Math.round(at.x) + 'px,' + Math.round(at.y) + 'px)'
      }
    }
    document.querySelector<HTMLElement>('#zones')!.hidden = !overlays['Zone labels']
    const sleepScale = clamp(s, 0.9, 2.8)
    const trailWidth = sleepTrail.width * sleepScale
    const trailHeight = sleepTrail.height * sleepScale
    const visible = [...w.agents]
      .sort((a, b) => a.y - b.y)
      .map((a) => {
        const pose = this.motion.pose(a, w.tick, this.reducedMotion.matches)
        const height = (modelFor(a) === 'Traveler' || pose.clip === 'rest' ? 32 : 43) * s
        return { a, ...this.screen(a), pose, height, highlight: a === chosen || a.id === this.hover }
      })
      .filter(
        ({ x, y }) => x >= -28 * s && x <= camera.w + 28 * s && y >= -3 * s && y <= camera.h + 44 * s,
      )
    for (const { a, x, y, highlight, pose } of visible) {
      ellipse({ x, y }, 12 * s, 4.5 * s, '#23391e61')
      if (highlight) {
        ellipse({ x, y }, 16 * s, 7 * s, '#fffad5', true)
        ellipse({ x, y }, 14 * s, 5 * s, '#2f543c99', true)
      }
      const image = this.sprite(a.id, pose)
      if (image.width === cell.width) {
        const size = s * 0.235
        c.imageSmoothingEnabled = size < 1
        c.drawImage(
          image,
          Math.round(x - cell.footX * size),
          Math.round(y - cell.footY * size),
          Math.round(cell.width * size),
          Math.round(cell.height * size),
        )
      } else {
        c.save()
        c.imageSmoothingEnabled = false
        c.translate(Math.round(x), Math.round(y))
        c.scale(a.facing, 1)
        c.drawImage(image, -15 * s, -32 * s, 30 * s, 35 * s)
        c.restore()
      }
    }
    // Overlay the same trail on every model, independently of cached body frames.
    const trails: Point[] = []
    for (const p of visible) {
      if (p.pose.clip !== 'rest') continue
      const reclining = isReclining(modelFor(p.a))
      const trailBase = (reclining ? 26 : 17) * s
      const y = p.y - trailBase
      // Start by the head, moving to the free side in a crowded shelter.
      const preferred = reclining && p.pose.facing >= 0 ? -1 : 1
      const left = p.x + preferred * 11 * s - (preferred < 0 ? trailWidth : 0)
      const crowded = trails.some(
        (t) => Math.abs(t.y - y) < trailHeight && Math.abs(t.x - left) < trailWidth,
      )
      const side =
        left < 0
          ? 1
          : left + trailWidth > camera.w
            ? -1
            : crowded && Math.min(p.x, camera.w - p.x) > 11 * s + trailWidth
              ? -preferred
              : preferred
      const x = p.x + side * 11 * s
      const time = this.reducedMotion.matches ? 0 : w.tick + p.a.id * 7
      drawSleep(c, x, y, sleepScale, time, side)
      trails.push({ x: side === 1 ? x : x - trailWidth, y })
      p.height = Math.max(p.height, trailBase + trailHeight)
    }
    c.imageSmoothingEnabled = false
    c.font = '800 11px "Nunito Sans Variable",sans-serif'
    c.textAlign = 'center'
    const labels: { x: number; top: number; bottom: number; width: number }[] = []
    for (const { a, x, y, highlight, height } of visible.sort(
      (a, b) =>
        Number(b.a === chosen) - Number(a.a === chosen) || Number(b.highlight) - Number(a.highlight),
    )) {
      if (highlight || overlays.Names || overlays['Individual IDs']) {
        const activity = a === chosen && this.compact
        const txt = [
          highlight || overlays.Names ? a.name : '',
          activity ? '· ' + a.plan.action : highlight || overlays['Individual IDs'] ? tag(a.id) : '',
        ]
          .filter(Boolean)
          .join(' ')
        if (activity) c.font = '800 13px "Nunito Sans Variable",sans-serif'
        c.fillStyle = activity ? '#12202c' : '#1a2434ef'
        c.beginPath()
        const width = Math.ceil(c.measureText(txt).width) + 12
        const cx = clamp(x, width / 2, camera.w - width / 2)
        const labelHeight = activity ? 24 : 16
        const above = y - height - labelHeight - 1
        const below = y + 6 * s
        const top =
          [above, below, above - 17, below + 17].find(
            (t) =>
              t >= 0 &&
              t + labelHeight <= camera.h &&
              !labels.some(
                (l) =>
                  l.top < t + labelHeight + 1 &&
                  t < l.bottom + 1 &&
                  Math.abs(l.x - cx) < (width + l.width) / 2 + 1,
              ) &&
              !trails.some(
                (trail) =>
                  t < trail.y &&
                  t + labelHeight > trail.y - trailHeight &&
                  cx + width / 2 > trail.x &&
                  cx - width / 2 < trail.x + trailWidth,
              ) &&
              (activity ||
                !visible.some(
                  (p) =>
                    p.a !== a &&
                    Math.abs(p.x - cx) < width / 2 + 10 * s &&
                    t < p.y + 3 * s &&
                    t + labelHeight > p.y - p.height,
                )),
          ) ?? clamp(above, 0, camera.h - labelHeight)
        labels.push({ x: cx, top, bottom: top + labelHeight, width })
        c.roundRect(cx - width / 2, top, width, labelHeight, 5)
        c.fill()
        c.fillStyle = highlight || overlays.Names ? aggressionColor(a.traits.aggression) : 'white'
        if (activity) c.fillStyle = '#a0f9d2'
        c.fillText(txt, cx, top + labelHeight / 2 + 4)
        if (activity) c.font = '800 11px "Nunito Sans Variable",sans-serif'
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
