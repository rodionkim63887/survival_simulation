import test from 'node:test'
import assert from 'node:assert/strict'
import { mapRuler, objectScale } from '../src/view/scale.ts'

test('doubling world width halves artwork scale and zooming back restores distances', () => {
  assert.equal(objectScale(1500), 1)
  assert.equal(objectScale(3000), 0.5)
  assert.deepEqual(mapRuler(1500, 1200, 1), { units: 100, length: 80 })
  assert.deepEqual(mapRuler(3000, 1200, 2), mapRuler(1500, 1200, 1))
  for (const width of [900, 1500, 3000, 3200]) {
    for (const zoom of [1, 1.25, 2, 4]) {
      const { units, length } = mapRuler(width, 375, zoom)
      assert.ok(length >= 39 && length <= 101)
      assert.equal(length, units * ((375 * zoom) / width))
    }
  }
})
