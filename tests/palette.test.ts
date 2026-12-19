import assert from 'node:assert/strict'
import test from 'node:test'
import { castColors, dyeMask, tint } from '../src/view/characters/palette.ts'
import { modelFor } from '../src/view/characters/motion.ts'
import { random } from '../src/sim/model.ts'
import { createWorld } from '../src/sim/world.ts'

test('each model uses all 64 seeded combinations before repeating, independently of the simulation', () => {
  const w = createWorld(),
    other = createWorld()
  w.rng = random(42)
  other.rng = random(42)
  const roster = ['Yumi', 'Saori', 'Tatsuya', 'Ryota', 'Daisuke', 'Maki', 'Kazuki', 'Akane'].flatMap(
    (name, index) =>
      Array.from({ length: 65 }, (_, i) => ({
        id: index * 65 + i + 1,
        name,
        sex:
          name === 'Tatsuya' || name === 'Ryota' || name === 'Daisuke' || name === 'Kazuki'
            ? ('Male' as const)
            : ('Female' as const),
      })),
  )
  const colors = castColors(w.config.seed, roster)
  assert.deepEqual(colors, castColors(w.config.seed, roster))
  assert.notDeepEqual(colors, castColors(w.config.seed + 1, roster))
  for (const first of [1, 66, 131, 196, 261, 326, 391, 456]) {
    const pairs = new Set(Array.from({ length: 64 }, (_, i) => JSON.stringify(colors.get(first + i))))
    assert.equal(pairs.size, 64)
    assert.ok(pairs.has(JSON.stringify(colors.get(first + 64))))
  }
  const cast = castColors(w.config.seed, w.roster)
  const originals = castColors(
    w.config.seed,
    w.roster.filter((a) => a.sex === 'Female'),
  )
  const maleColors = new Set<string>()
  for (const a of w.roster) {
    assert.ok(cast.has(a.id))
    if (a.sex === 'Female') assert.deepEqual(cast.get(a.id), originals.get(a.id))
    else maleColors.add(JSON.stringify([modelFor(a), cast.get(a.id)]))
  }
  assert.equal(maleColors.size, w.roster.length - originals.size)
  assert.equal(w.rng(), other.rng())
})

test('namesakes have no special palette and can change both colors with the seed', () => {
  const roster = [
    { id: 1, sex: 'Female', name: 'Yumi' },
    { id: 2, sex: 'Female', name: 'Saori' },
    { id: 3, sex: 'Female', name: 'Maki' },
    { id: 4, sex: 'Male', name: 'Kazuki' },
    { id: 5, sex: 'Male', name: 'Tatsuya' },
    { id: 6, sex: 'Male', name: 'Ryota' },
    { id: 7, sex: 'Male', name: 'Daisuke' },
    { id: 8, sex: 'Female', name: 'Akane' },
  ] as const
  const renamed = roster.map((a, i) => ({
    ...a,
    name: ['Mai', 'Nao', 'Aya', 'Hiro', 'Eiji', 'Akio', 'Koji', 'Reina'][i],
  }))
  assert.deepEqual(roster.map(modelFor), renamed.map(modelFor))
  const casts = Array.from({ length: 12 }, (_, seed) => {
    const cast = castColors(seed, [...roster])
    assert.deepEqual(cast, castColors(seed, renamed))
    return cast
  })
  for (const { id } of roster) {
    assert.ok(new Set(casts.map((cast) => cast.get(id)!.hair)).size > 1)
    assert.ok(new Set(casts.map((cast) => cast.get(id)!.dress)).size > 1)
  }
})

test('warm skin at the hairline, sleeves, and sword stay clear of Saori’s dyes', () => {
  const w = 2160
  const pixels = new Uint8ClampedArray(w * 624 * 4)
  const at = (cell: number, x: number, y: number) =>
    (Math.floor(cell / 9) * 208 + y) * w + (cell % 9) * 240 + x
  const skin = [
    at(0, 137, 65),
    at(1, 112, 70),
    at(3, 120, 60),
    at(4, 130, 73),
    at(6, 88, 130),
    at(7, 186, 100),
    at(12, 113, 70),
    at(18, 140, 70),
    at(21, 160, 100),
    at(24, 163, 107),
    at(25, 130, 67),
    at(26, 135, 68),
  ]
  const braid = at(3, 104, 96),
    dress = at(3, 120, 142)
  for (const i of [...skin, braid]) pixels.set([246, 196, 135, 255], i * 4)
  pixels.set([142, 137, 96, 194], dress * 4)
  const mask = dyeMask('Saori', 'poses', pixels, w)
  assert.ok(mask[braid] > 0 && mask[dress] < 0)
  for (const i of skin) assert.equal(mask[i], 0)
  const original = pixels.slice()
  tint(pixels, mask, { hair: 2, dress: 4 })
  for (const i of skin)
    assert.deepEqual(pixels.slice(i * 4, i * 4 + 4), original.slice(i * 4, i * 4 + 4))
  assert.equal(pixels[dress * 4 + 3], 194)
  const final = original.slice()
  tint(final, mask, { hair: 3, dress: 6 })
  tint(pixels, mask, { hair: 3, dress: 6 })
  assert.deepEqual(pixels, final)
})

test('Yumi’s purple eyes, hair and dress have separate masks even for identical colors', () => {
  const w = 2160,
    pixels = new Uint8ClampedArray(w * 624 * 4)
  const eye = 64 * w + 3 * 240 + 108,
    bangs = 49 * w + 3 * 240 + 120,
    dress = 136 * w + 3 * 240 + 120
  for (const i of [eye, bangs, dress]) pixels.set([131, 82, 113, 255], i * 4)
  const mask = dyeMask('Yumi', 'poses', pixels, w)
  assert.equal(mask[eye], 0)
  assert.ok(mask[bangs] > 0 && mask[dress] < 0)
})

test('Yumi keeps front clips while the angled sheets supply hair behind the moving pair', () => {
  const width = 2160
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const front = 40 * width + 3 * 240 + 148
  const profile = 42 * width + 144
  const picking = (2 * 208 + 67) * width + 3 * 240 + 185
  for (const p of [front, profile, picking]) pixels.set([255, 240, 213, 255], p * 4)
  const mask = dyeMask('Yumi', 'poses', pixels, width)
  assert.equal(mask[front], 0)
  assert.ok(mask[profile] > 0 && mask[picking] > 0)
})

test('Tatsuya dyes hair, beard and tunic without recoloring skin, boots or belts', () => {
  for (const [sheet, width, height, locks, beard, cloth, skin, leather] of [
    ['poses', 2160, 624, [118, 31], [140, 78], [99, 93], [143, 48], [116, 125]],
    ['face', 512, 600, [195, 90], [252, 416], [102, 540], [250, 276], [389, 525]],
    ['rest', 168, 120, [41, 20], [55, 61], [46, 80], [57, 49], [153, 109]],
  ] as const) {
    const index = ([x, y]: readonly number[]) => y * width + x
    const pixels = new Uint8ClampedArray(width * height * 4)
    pixels.set([247, 196, 154, 255], 4 * index(skin))
    for (const point of [locks, beard, leather]) pixels.set([154, 108, 78, 255], 4 * index(point))
    pixels.set([84, 85, 63, 255], 4 * index(cloth))
    const mask = dyeMask('Tatsuya', sheet, pixels, width)
    assert.ok(mask[index(locks)] > 0)
    assert.equal(mask[index(locks)], mask[index(beard)])
    assert.ok(mask[index(cloth)] < 0)
    assert.equal(mask[index(skin)], 0)
    assert.equal(mask[index(leather)], 0)
  }
})

test('Tatsuya keeps the eyes and fruit separate from the hair color while crouching and eating', () => {
  const width = 2160
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const at = (frame: number, x: number, y: number) =>
    (Math.floor(frame / 9) * 208 + y) * width + (frame % 9) * 240 + x
  const forelock = at(21, 174, 68)
  const eye = at(21, 150, 95)
  const apple = at(23, 140, 78)
  for (const p of [forelock, eye, apple]) pixels.set([158, 92, 52, 255], 4 * p)
  const mask = dyeMask('Tatsuya', 'poses', pixels, width)
  assert.ok(mask[forelock] > 0)
  assert.equal(mask[eye], 0)
  assert.equal(mask[apple], 0)
})

test('Ryota keeps the club, skin, eyes and water bottle outside the hair and tunic masks', () => {
  const width = 2160
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const at = (frame: number, x: number, y: number) =>
    (Math.floor(frame / 9) * 208 + y) * width + (frame % 9) * 240 + x
  const hair = at(17, 168, 44)
  const club = at(15, 182, 59)
  const sleeve = at(3, 98, 103)
  const bottle = at(26, 157, 80)
  const eye = at(3, 110, 62)
  const cheek = at(21, 142, 96)
  for (const i of [hair, club, eye]) pixels.set([157, 99, 68, 255], i * 4)
  for (const i of [sleeve, bottle]) pixels.set([85, 93, 121, 255], i * 4)
  pixels.set([251, 201, 164, 255], cheek * 4)
  const mask = dyeMask('Ryota', 'poses', pixels, width)
  assert.ok(mask[hair] > 0 && mask[sleeve] < 0)
  for (const i of [club, bottle, eye, cheek]) assert.equal(mask[i], 0)
})

test('Daisuke dyes silver locks and the cape independently of the spearhead, bottle and clasp', () => {
  const width = 2160
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const at = (frame: number, x: number, y: number) =>
    (Math.floor(frame / 9) * 208 + y) * width + (frame % 9) * 240 + x
  const glint = at(4, 122, 61),
    hair = at(25, 149, 36),
    cape = at(3, 105, 97),
    steel = at(6, 185, 33),
    bottle = at(25, 158, 100),
    clasp = at(3, 128, 95)
  for (const i of [hair, steel, clasp, glint]) pixels.set([225, 211, 205, 255], i * 4)
  for (const i of [cape, bottle]) pixels.set([69, 72, 96, 255], i * 4)
  const mask = dyeMask('Daisuke', 'poses', pixels, width)
  assert.ok(mask[hair] > 0 && mask[cape] < 0)
  for (const i of [steel, bottle, clasp, glint]) assert.equal(mask[i], 0)
})

test('Maki separates the red buns from the skirt while protecting the apple and boots', () => {
  const width = 9 * 240
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const samples = [
    // Cell, local coordinates, red, green, blue
    [3, 118, 40, 210, 99, 63],
    [3, 102, 104, 243, 134, 50],
    [3, 121, 140, 212, 96, 62],
    [3, 120, 101, 247, 200, 113],
    [2, 143, 162, 201, 119, 84],
    [21, 178, 169, 167, 46, 41],
    [23, 145, 90, 212, 50, 36],
    [23, 145, 148, 212, 96, 62],
  ]
  const points = samples.map(([cell, x, y, r, g, b]) => {
    const p = (Math.floor(cell / 9) * 208 + y) * width + (cell % 9) * 240 + x
    pixels.set([r, g, b, 255], p * 4)
    return p
  })
  const mask = dyeMask('Maki', 'poses', pixels, width)
  assert.deepEqual(
    points.map((p) => Math.sign(mask[p])),
    [1, -1, -1, 0, 0, 0, 0, -1],
  )
})

test('Kazuki keeps spectacles, staff and book separate from dark hair and gold cape', () => {
  const width = 9 * 240
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const at = (i: number, x: number, y: number) =>
    (Math.floor(i / 9) * 208 + y) * width + (i % 9) * 240 + x
  const hair = at(3, 110, 30)
  const cape = at(3, 99, 103)
  const rims = [at(3, 110, 61), at(21, 147, 100), at(26, 133, 64)]
  const staff = at(6, 178, 73)
  for (const p of [hair, ...rims, staff]) pixels.set([102, 78, 70, 255], 4 * p)
  pixels.set([213, 152, 73, 255], 4 * cape)
  const mask = dyeMask('Kazuki', 'poses', pixels, width)
  assert.ok(mask[hair] > 0 && mask[cape] < 0)
  for (const p of [...rims, staff]) assert.equal(mask[p], 0)

  const seated = new Uint8ClampedArray(144 * 144 * 4)
  const book = 144 * 111 + 64
  seated.set([102, 78, 70, 255], 4 * book)
  assert.equal(dyeMask('Kazuki', 'rest', seated, 144)[book], 0)
})

test('Akane dyes her ponytail and scarf independently of steel, earrings, skin and supplies', () => {
  const width = 9 * 240
  const pixels = new Uint8ClampedArray(width * 624 * 4)
  const samples = [
    // Cell, local coordinates, red, green, blue
    [3, 92, 56, 70, 80, 78],
    [6, 91, 46, 104, 112, 101],
    [3, 119, 100, 173, 78, 66],
    [9, 120, 120, 112, 55, 46],
    [3, 115, 76, 247, 176, 115],
    [3, 87, 83, 240, 168, 49],
    [15, 68, 96, 125, 127, 128],
    [6, 178, 94, 125, 127, 128],
    [23, 135, 91, 187, 48, 42],
    [26, 151, 87, 104, 112, 114],
  ]
  const points = samples.map(([cell, x, y, r, g, b]) => {
    const p = (Math.floor(cell / 9) * 208 + y) * width + (cell % 9) * 240 + x
    pixels.set([r, g, b, 255], p * 4)
    return p
  })
  const mask = dyeMask('Akane', 'poses', pixels, width)
  assert.deepEqual(
    points.map((p) => Math.sign(mask[p])),
    [1, 1, -1, -1, 0, 0, 0, 0, 0, 0],
  )
})
