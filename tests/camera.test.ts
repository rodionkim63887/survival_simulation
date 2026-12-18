import test from 'node:test'
import assert from 'node:assert/strict'
import { MapCamera } from '../src/view/camera.ts'

const world = { width: 1500, height: 840 }
const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' ≠ ' + expected)

test('100% fills wide and portrait screens with a uniform scale and reachable edges', () => {
  for (const [w, h] of [
    [390, 788],
    [1280, 652],
    [844, 334],
    [900, 504],
    [700, 700],
  ]) {
    const camera = new MapCamera(world, w, h)
    const middle = camera.screen({ x: 750, y: 420 })
    close(middle.x, w / 2)
    close(middle.y, h / 2)
    close(camera.width / camera.height, 1500 / 840)
    close(camera.screen({ x: 850, y: 520 }).x - middle.x, camera.screen({ x: 850, y: 520 }).y - middle.y)
    assert.ok(camera.width >= w - 1e-8 && camera.height >= h - 1e-8)
    camera.panTo(1e5, 1e5)
    close(camera.x, 0)
    close(camera.y, 0)
    camera.panTo(-1e5, -1e5)
    close(camera.x + camera.width, w)
    close(camera.y + camera.height, h)
  }
})

test('zoom stays anchored and resize preserves the viewed location and zoom', () => {
  const camera = new MapCamera(world, 390, 788)
  const point = { x: 680, y: 400 }
  const before = camera.screen(point)
  camera.magnify(2, before)
  close(camera.screen(point).x, before.x)
  close(camera.screen(point).y, before.y)
  camera.focus(point)
  camera.resize(900, 450)
  close(camera.zoom, 2)
  close(camera.screen(point).x, 450)
  close(camera.screen(point).y, 225)
})

test('explicit fit centers the complete world across rotation, reset restores pannable coverage', () => {
  const camera = new MapCamera(world, 375, 800)
  camera.reset(true)
  close(camera.width, 375)
  close(camera.height, 210)
  close(camera.y, 295)
  camera.resize(800, 375)
  close(camera.height, 375)
  close(camera.width, 375 / 0.56)
  close(camera.x, (800 - camera.width) / 2)
  camera.reset()
  close(camera.zoom, 1)
  close(camera.width, 800)
  close(camera.height, 448)
})
