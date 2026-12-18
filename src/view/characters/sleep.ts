import type { Ctx } from '../art.ts'

// The trail starts next to the head. Keep the letters upright even when
// moving the trail to the left near the edge of the map.
export const sleepTrail = { width: 18, height: 21, frames: 18 }

export function drawSleep(c: Ctx, x: number, y: number, scale: number, time: number, side = 1) {
  c.save()
  for (let i = 0; i < 2; i++) {
    const wave = Math.sin((time / sleepTrail.frames - i / 3) * 2 * Math.PI)
    const height = Math.max(5, Math.round((7 + 2 * i) * scale))
    const width = Math.round(height * 0.78)
    const border = Math.max(1, Math.round(scale))
    const left = Math.round(x + side * (1 + 8 * i) * scale) - (side < 0 ? width : 0)
    const top = Math.round(y - (3 + 6 * i + 1.5 * wave) * scale) - height
    const bar = Math.max(1, Math.round(height / 5))
    for (const pad of [border, 0]) {
      c.fillStyle = pad ? '#19203f' : wave > 0.35 ? '#ffffff' : '#a6eaff'
      const rect = (dx: number, dy: number, w: number) =>
        c.fillRect(left + dx - pad, top + dy - pad, w + 2 * pad, bar + 2 * pad)
      rect(0, 0, width)
      rect(0, height - bar, width)
      for (let j = 1; j <= 4; j++) {
        rect(Math.round((width - bar) * (1 - j / 5)), Math.round(((height - bar) * j) / 5), bar)
      }
    }
  }
  c.restore()
}
