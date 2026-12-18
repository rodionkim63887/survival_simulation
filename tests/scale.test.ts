import test from 'node:test'
import assert from 'node:assert/strict'
import { mapRuler, objectScale } from '../src/view/scale.ts'

test('doubling world width halves artwork scale and zooming back restores distances', () => {
  assert.equal(objectScale(1500), 1)
  assert.equal(objectScale(3000), 0.5)
  assert.deepEqual(mapRuler(1200 / 1500), { units: 100, length: 80 })
  assert.deepEqual(mapRuler((2 * 1200) / 3000), mapRuler(1200 / 1500))
  for (const width of [900, 1500, 3000, 3200]) {
    for (const zoom of [1, 1.25, 2, 4]) {
      const { units, length } = mapRuler((375 * zoom) / width)
      assert.ok(length >= 39 && length <= 101)
      assert.equal(length, units * ((375 * zoom) / width))
    }
  }
})
