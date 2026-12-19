import test from 'node:test'
import assert from 'node:assert/strict'
import { MapCamera } from '../src/view/camera.ts'
import { MapGestures } from '../src/view/gestures.ts'

test('pinch zoom and pan keep the original map location between the fingers', () => {
  const camera = new MapCamera({ width: 1500, height: 840 }, 750, 420)
  const gestures = new MapGestures()
  gestures.down(1, { x: 325, y: 210 })
  gestures.down(2, { x: 425, y: 210 })
  for (const [id, x] of [
    [1, 300],
    [2, 500],
  ]) {
    const g = gestures.move(id, { x, y: 180 })
    assert.ok(g?.kind === 'pinch')
    camera.magnify(g.factor, g.from, g.to)
  }
  assert.ok(Math.abs(camera.zoom - 2) < 1e-8)
  const middle = camera.screen({ x: 750, y: 420 })
  assert.ok(Math.abs(middle.x - 400) < 1e-8 && Math.abs(middle.y - 180) < 1e-8)
  assert.equal(gestures.end(2, { x: 500, y: 180 }), false)
  assert.equal(gestures.move(1, { x: 301, y: 179 }), undefined)
  assert.deepEqual(gestures.move(1, { x: 320, y: 181 }), { kind: 'pan', dx: 20, dy: 1 })
  assert.equal(gestures.end(1, { x: 320, y: 181 }), false)
})

test('only a single, uncancelled tap can pick a character', () => {
  const gestures = new MapGestures()
  const p = { x: 50, y: 100 }
  gestures.down(2, p)
  gestures.down(3, p)
  assert.equal(gestures.end(2), false)
  assert.equal(gestures.end(3, p), false)
  gestures.down(4, p)
  gestures.move(4, { x: 20, y: 100 })
  assert.equal(gestures.end(4, p), false)
  gestures.down(5, p)
  assert.equal(gestures.end(5, { x: 51, y: 99 }), true)
  assert.equal(gestures.end(5), false)
})
