import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { body, cell } from '../src/view/characters/body.ts'
import type { Pose } from '../src/view/characters/motion.ts'

const directions = [0, 1, 2, 3, 4, -3, -2, -1] as const

// Track vertical canvas transforms so the joins are tested in screen space.
function slices(model: 'Yumi' | 'Saori', pose: Pose) {
  let y = 0,
    scale = 1
  const stack: [number, number][] = []
  const draws: { x: number; top: number; bottom: number; start: number; end: number }[] = []
  const ctx = {
    save() {
      stack.push([y, scale])
    },
    restore() {
      ;[y, scale] = stack.pop()!
    },
    scale(_: number, sy: number) {
      scale *= sy
    },
    translate(_: number, dy: number) {
      y += dy * scale
    },
    drawImage(
      _: unknown,
      x: number,
      top: number,
      _w: number,
      h: number,
      _dx: number,
      dy: number,
      _dw: number,
      dh: number,
    ) {
      draws.push({ x, top, bottom: top + h, start: y + dy * scale, end: y + (dy + dh) * scale })
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    clip() {},
    fillRect() {},
  }
  body(ctx as unknown as CanvasRenderingContext2D, {} as CanvasImageSource, model, pose)
  assert.equal(stack.length, 0)
  return draws
}

test('rest uses complete seated drawings and keeps the ground contact fixed during breathing', () => {
  const png = readFileSync(new URL('../src/view/characters/assets/rest.png', import.meta.url))
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [384, 256])
  for (const model of ['Yumi', 'Saori'] as const)
    for (const facing of directions) {
      const [a, b] = [0, 1].map((frame) => {
        const parts = slices(model, { clip: 'rest', frame, facing })
        assert.equal(parts.length, 1)
        const [pose] = parts
        assert.equal(pose.top, model === 'Yumi' ? 0 : 128)
        assert.equal(pose.x, 128 * (facing === 0 ? 0 : Math.abs(facing) < 3 ? 1 : 2))
        return pose
      })
      assert.equal(a.end, b.end)
      assert.notEqual(a.start, b.start)
    }
})

test('boots meet the moving hem on every walk and run frame', () => {
  for (const model of ['Yumi', 'Saori'] as const)
    for (const facing of directions)
      for (const clip of ['walk', 'run'] as const)
        for (let frame = 0; frame < 4; frame++) {
          const parts = slices(model, { clip, frame, facing })
          const hem = parts.find((p) => p.top < 100 && p.bottom >= 165)!
          const boots = parts.filter((p) => p.top >= 165)
          assert.equal(boots.filter((p) => Math.abs(p.start - hem.end) < 0.001).length, 2)
          assert.ok(Math.abs(Math.max(...boots.map((p) => p.end)) - cell.footY) < 0.001)
        }
})
