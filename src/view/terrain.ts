import { type World, random, dist } from '../sim/model.ts'
import { river, riverWidth, forestEdge, bridges } from '../sim/world.ts'
import { objectScale } from './scale.ts'
import { surface, pen, cabin, tree } from './art.ts'

export const mapWidth = 900,
  mapHeight = 504
export function terrain(w: World, aspect = 1) {
  const sizeFactor = objectScale(w.width),
    stretch = Math.min(1.3, Math.max(0.36, aspect)) ** 0.74,
    syArt = sizeFactor * stretch,
    sxArt = sizeFactor * stretch ** -0.42
  const W = mapWidth,
    H = mapHeight,
    scale = W / w.width,
    r = random(w.config.seed + 413)
  const ctx = surface(W, H),
    { box, oval, pixels } = pen(ctx)
  ctx.imageSmoothingEnabled = false
  const sx = w.safe.x * scale,
    sy = w.safe.y * scale
  const mid = (y: number) => river(w, y / scale) * scale
  const bank = (y: number) => riverWidth(w, y / scale) * scale
  const field = Array.from({ length: 4096 }, () => r())
  function noise(x: number, y: number, d: number) {
    const i = Math.floor(x / d),
      j = Math.floor(y / d),
      u = x / d - i,
      v = y / d - j
    const get = (x: number, y: number) => field[(x * 1193 + y * 379 + 409600) % 4096]
    return (
      (1 - v) * (get(i, j) * (1 - u) + get(i + 1, j) * u) +
      v * (get(i, j + 1) * (1 - u) + get(i + 1, j + 1) * u)
    )
  }
  const meadow = ['#7bbb52', '#88c656', '#93ce5d', '#9bd362', '#a4d765', '#add966']
  const grove = ['#46964a', '#54a64a', '#62b34e', '#72bb50', '#7ac153', '#89c758']
  const sand = ['#e1b36d', '#f2cd85', '#ffdf93', '#fad68a']
  function path(x: number, y: number) {
    const u = x / W,
      v = y / H
    // Worn routes diverge from the clearing toward the two crossings.
    const west = 0.54 + 0.047 * Math.sin(u * 19 - 1.9) + 0.026 * Math.cos(u * 36)
    const north =
      u < 0.72
        ? 0.295 + 0.23 * ((u - 0.72) / 0.23) ** 2 + 0.017 * Math.sin(u * 44)
        : 0.295 - 0.14 * Math.sin((u - 0.72) * 9)
    const south =
      u < 0.76
        ? 0.747 - 0.24 * ((u - 0.76) / 0.27) ** 2 + 0.018 * Math.cos(u * 26)
        : 0.747 + 0.12 * Math.sin((u - 0.76) * 11)
    const branch = 0.47 + 0.025 * Math.cos(v * 12) + 0.058 * Math.sin(v * 7)
    return Math.min(
      u < 0.5 ? Math.abs(v - west) * H : 999,
      u > 0.48 ? Math.abs(v - north) * H : 999,
      u > 0.48 ? Math.abs(v - south) * H : 999,
      v > 0.48 ? Math.abs(u - branch) * W : 999,
    )
  }
  const land = (x: number, y: number) => Math.abs(x - mid(y)) - bank(y)
  for (let y = 0; y < H; y++) {
    const edge = forestEdge(y / H) * W
    for (let x = 0; x < W; x++) {
      const grain = noise(x, y, 5),
        light = noise(x, y, 31) * 0.52 + 0.27 * noise(x, y, 12) + 0.16 * grain + 0.05 * r()
      const forest =
        x < edge + (noise(x, y, 33) - 0.5) * 79 || x > W * 0.92 + 50 * (noise(x, y, 42) - 0.6)
      const depth = land(x, y) + (grain - 0.5) * 4
      const trail = path(x, y) + (grain - 0.5) * 5 + (noise(x, y, 17) - 0.5) * 7
      let color = (forest ? grove : meadow)[Math.min(5, Math.floor(light * 6))]
      const plaza = Math.hypot((x - sx) * 0.79, y - sy) < 32 + grain * 9
      if ((trail < 6 || plaza) && depth > 0)
        color = sand[r() < 0.07 ? 0 : light > 0.57 ? 2 : light > 0.42 ? 3 : 1]
      else if (trail < 9 && r() < 0.48) color = '#d0cd6a'
      if (depth < 7) {
        color =
          depth > 4
            ? '#bad365'
            : depth > 2
              ? '#fce195'
              : depth > 0
                ? '#d59752'
                : depth > -2
                  ? '#a86c43'
                  : depth > -3
                    ? '#fff8c7'
                    : depth > -6
                      ? '#91edda'
                      : depth > -10
                        ? '#5ad9df'
                        : depth > -14
                          ? '#42c8df'
                          : light > 0.58
                            ? '#38bbde'
                            : light > 0.42
                              ? '#32b1d9'
                              : '#30a9d6'
      }
      box(x, y, 1, 1, color)
    }
  }
  for (let i = 0; i < 11500; i++) {
    const x = Math.floor(r() * W),
      y = Math.floor(r() * H),
      d = land(x, y)
    if (d < -6) {
      if (r() < 0.22) {
        box(x, y, 2 + r() * 6, 1, '#bcf8ff94')
        if (r() < 0.34) box(x + 3, y - 1, 3, 1, '#ecffffb0')
      }
    } else if (d > 7) {
      if (path(x, y) < 8 || Math.hypot(x - sx, y - sy) < 42) continue
      const tint = r() < 0.46 ? '#487d363d' : '#f3ff834f'
      box(x, y, 1 + r() * 3, 1, tint)
      if (r() < 0.24) {
        box(x, y - 2, 1, 2, tint)
        box(x + 2, y - 1, 1, 1, tint)
      }
    }
  }
  function rock(x: number, y: number, size: number) {
    oval(x, y, size, Math.ceil(size * 0.54), '#43574b')
    oval(x, y - 1, size - 1, Math.ceil(size * 0.51), '#82968a')
    oval(x - 1, y - 2, size - 2, Math.floor(size * 0.35), '#bac6a7')
  }
  for (let i = 0; i < 510; i++) {
    const x = r() * W,
      y = r() * H,
      d = land(x, y)
    if (path(x, y) < 11 || d < 6 || Math.hypot(x - sx, y - sy) < 51) continue
    if (i < 47) {
      rock(x, y, 3 + Math.floor(4 * r()))
      rock(x + 6, y + 2, 3)
    } else {
      const color = ['#fff7c9', '#ffdf4d', '#ff9672', '#faf5ed'][i % 4]
      for (let j = 0; j < 2 + r() * 3; j++) {
        const u = x + r() * 13,
          v = y + r() * 9
        box(u, v, 1, 3, '#558d3b')
        box(u - 1, v, 3, 1, color)
        box(u, v - 1, 1, 2, color)
      }
    }
  }
  for (let i = 0; i < 110; i++) {
    const y = r() * H,
      x = mid(y) + (r() < 0.5 ? 1 : -1) * (bank(y) + r() * 14 - 8)
    if (i % 4 === 0) rock(x, y, 3 + Math.floor(4 * r()))
    else
      for (let j = 0; j < 7; j++) {
        const h = 3 + Math.floor(r() * 7)
        box(x + j, y - h, 1, h, j % 2 ? '#528d38' : '#82b840')
        if (j === 1 || j === 5) box(x + j, y - h - 2, 1, 3, '#9f532a')
      }
  }
  for (const v of bridges) {
    const y = Math.round(v * H),
      x = Math.round(mid(y)),
      size = Math.round(bank(y)) + 15
    box(x - size, y - 9, size * 2 + 3, 24, '#5a3d2b')
    box(x - size, y - 9, size * 2 + 3, 21, '#985931')
    for (let j = -size; j < size; j += 5) {
      box(x + j, y - 9, 4, 20, '#d69450')
      box(x + j, y - 9, 1, 20, '#f2bc67')
      box(x + j + 2, y - 5, 1, 1, '#975630')
      box(x + j + 2, y + 7, 1, 1, '#975630')
    }
    for (const h of [-12, 8]) {
      box(x - size, y + h, size * 2 + 2, 4, '#633c26')
      box(x - size, y + h, size * 2 + 2, 2, '#f8bb60')
      for (let j = -size; j <= size + 1; j += Math.round(size / 2)) {
        box(x + j - 2, y + h - 3, 5, 9, '#5f3a29')
        box(x + j - 1, y + h - 1, 3, 6, '#b5723d')
        box(x + j - 1, y + h - 2, 3, 2, '#ffcf76')
      }
    }
  }
  const trees = Array.from({ length: 20 }, (_, i) => tree(i, i >= 8 && i < 16, i >= 16))
  const objects: { x: number; y: number; image: HTMLCanvasElement; size: number }[] = []
  for (let i = 0; i < 1350 / sizeFactor ** 2; i++) {
    const x = r() * W,
      y = r() * (H + 35)
    const dense = x < forestEdge(y / H) * W - 26 || x > W * 0.944 || y < 19 || y > H + 7
    const bush = r() < 0.28
    if (
      bridges.some(
        (v) =>
          Math.abs(x - mid(v * H)) < bank(v * H) + 32 * sizeFactor &&
          y > v * H - 14 &&
          y < v * H + 14 + (bush ? 15 : 60) * syArt,
      )
    )
      continue
    if (
      (!dense && r() > 0.105) ||
      land(x, y) < 17 * sizeFactor ||
      path(x, y) < 6 + (bush ? 7 : 14) * sizeFactor ||
      Math.hypot(x - sx, y - sy) < w.radius * scale + 12 * sizeFactor
    )
      continue
    if (
      !bush &&
      w.plants.some((p) => Math.hypot(x - scale * p.x, y - 20 * syArt - scale * p.y) < 18 * sizeFactor)
    )
      continue
    if (objects.some((p) => dist(p, { x, y }) < (bush ? 13 : dense ? 20 : 39) * sizeFactor)) continue
    const image = trees[Math.floor(bush ? 16 + r() * 4 : r() * 16)]
    objects.push({ x, y, image, size: 0.72 + r() * 0.54 })
  }
  for (const { x, y, image, size } of objects.sort((a, b) => a.y - b.y))
    ctx.drawImage(
      image,
      Math.round(x - 28 * size * sxArt),
      Math.round(y - 60 * size * syArt),
      Math.round(56 * size * sxArt),
      Math.round(68 * size * syArt),
    )
  ctx.beginPath()
  ctx.arc(sx, sy, w.radius * scale, 0, Math.PI * 2)
  ctx.fillStyle = '#ffef8425'
  ctx.fill()
  ctx.strokeStyle = '#fff9b3'
  ctx.lineWidth = 1.6
  ctx.setLineDash([5, 4])
  ctx.stroke()
  for (const [i, p] of w.shelters.entries()) {
    ctx.drawImage(
      cabin(i),
      Math.round(p.x * scale - 28 * sxArt),
      Math.round(p.y * scale - 46 * syArt),
      Math.round(54 * sxArt),
      Math.round(51 * syArt),
    )
  }
  ctx.save()
  ctx.translate(sx, sy)
  ctx.scale(sxArt, syArt)
  pixels(
    -10,
    -6,
    [
      '.........y.........',
      '........yo.........',
      '......y.yoo........',
      '......oywoyo.......',
      '.....ooywyoo.......',
      '.....rywwwyo.......',
      '......ryyyro.......',
      '...dd..rrr..dd.....',
      '..dbbddd.dddbbd....',
      '..dddbbbbbbddd.....',
      '.....dddddd........',
    ],
    { d: '#6d4226', b: '#a66429', o: '#ff8c20', y: '#ffdf36', w: '#fff7bf', r: '#ed4b20' },
  )
  ctx.restore()
  return ctx.canvas
}
