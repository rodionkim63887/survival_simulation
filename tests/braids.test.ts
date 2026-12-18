import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pixelBraids } from '../src/view/characters/braidPixels.ts'
import { castBraids } from '../src/view/characters/motion.ts'
import { braidPoses, type BraidArt } from '../src/view/characters/braids.ts'
import {
  cellOrigin,
  columns,
  frameHeight,
  frameWidth,
  poseCells,
} from '../src/view/characters/fullBody.ts'
import { dyeMask, tint } from '../src/view/characters/palette.ts'

test('Saori keeps her forward braids while other wearers alternate independently of other models', () => {
  const styles = castBraids([
    { id: 2, sex: 'Female', name: 'Nao' },
    { id: 3, sex: 'Female', name: 'Saori' },
    { id: 4, sex: 'Male', name: 'Hiro' },
    { id: 6, sex: 'Female', name: 'Aoi' },
    { id: 9, sex: 'Female', name: 'Yumi' },
    { id: 10, sex: 'Female', name: 'Mei' },
  ])
  assert.deepEqual(
    [...styles],
    [
      [2, 'back'],
      [3, 'forward'],
      [6, 'forward'],
      [10, 'back'],
    ],
  )
})

function strip(direction: string) {
  const png = readFileSync(
    new URL(`../src/view/characters/assets/saori-forward-${direction}.png`, import.meta.url),
  )
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) } as HTMLImageElement
}

test('the full stride and rear combat drawings stay in their cells with the same boot anchor', () => {
  const art: BraidArt = { front: strip('front'), side: strip('side'), rear: strip('rear') }
  const cells = new Set<number>()
  const ctx = {
    canvas: {},
    clearRect() {},
    drawImage(
      source: HTMLImageElement,
      u: number,
      v: number,
      w: number,
      h: number,
      x: number,
      y: number,
      width: number,
      height: number,
    ) {
      if (source === this.canvas) return
      assert.ok(u >= 0 && v >= 0 && u + w <= source.width && v + h <= source.height)
      const cell = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
      assert.ok(!cells.has(cell))
      cells.add(cell)
      const origin = cellOrigin(cell)
      assert.ok(x + width <= origin.x + frameWidth)
      assert.equal(y + height, origin.y + 192)
    },
  } as unknown as CanvasRenderingContext2D
  for (const style of ['forward', 'back']) {
    cells.clear()
    if (style === 'back') art.outfit = { front: art.front, back: art.rear }
    braidPoses(ctx, 'poses', art)
    for (const facing of [0, 1, 2, 3, 4, -3, -2, -1] as const) {
      const rear = Math.abs(facing) >= 3
      for (const clip of ['idle', 'walk', 'run', 'guard', 'attack'] as const) {
        for (let frame = 0; frame < 4; frame++) {
          const [cell] = poseCells('Saori', { facing, clip, frame })
          const replaced = rear ? style === 'forward' : clip !== 'attack' && clip !== 'guard'
          assert.equal(cells.has(cell), replaced, `${style} ${facing} ${clip} ${frame}`)
        }
      }
    }
    assert.ok(cells.has(21) && cells.has(24))
  }
})

test('hair dye follows both chest plaits through the stride and only long back plaits reach the rear bodice', () => {
  const width = frameWidth * columns
  const pixels = new Uint8ClampedArray(width * frameHeight * 3 * 4)
  function samples(cells: number[]) {
    return cells.flatMap((cell) => {
      const { x, y } = cellOrigin(cell)
      return [102, 138].map((dx) => {
        const i = (y + 105) * width + x + dx
        pixels.set([250, 193, 118, 255], i * 4)
        return i
      })
    })
  }
  const chest = samples([3, 12, 13])
  const back = samples([9, 10])
  const forward = dyeMask('Saori', 'poses', pixels, width, 'forward')
  const trailing = dyeMask('Saori', 'poses', pixels, width, 'back')
  assert.ok(chest.every((i) => forward[i] > 0))
  assert.ok(back.every((i) => forward[i] === 0 && trailing[i] > 0))
})

test('the sections over each shoulder take the same dye as the crown, including while seated', () => {
  // Probe both woven sections and the collar between them on each rear drawing.
  const shoulders = [
    [9, 94, 90, 146, 90, 120, 87],
    [10, 102, 83, 142, 86, 120, 85],
    [5, 102, 92, 136, 94, 114, 91],
    [11, 97, 94, 135, 92, 114, 91],
    [15, 97, 96, 142, 97, 117, 95],
    [16, 95, 98, 139, 90, 120, 95],
    [17, 92, 96, 145, 95, 118, 94],
  ]
  for (const sheet of ['poses', 'rest'] as const) {
    const seated = sheet === 'rest'
    const width = seated ? 384 : columns * frameWidth
    const pixels = new Uint8ClampedArray(width * (seated ? 256 : frameHeight * 3) * 4)
    const points = seated ? [[2, 32, 70, 56, 63, 46, 71]] : shoulders
    const hair: number[] = [],
      collars: number[] = []
    for (const [cell, lx, ly, rx, ry, cx, cy] of points) {
      const { x, y } = seated ? { x: 256, y: 128 } : cellOrigin(cell)
      const at = (u: number, v: number) => (y + v) * width + x + u
      hair.push(at(seated ? 64 : 120, 32), at(lx, ly), at(rx, ry))
      collars.push(at(cx, cy))
    }
    const blonde = [250, 193, 118, 255]
    for (const p of [...hair, ...collars]) pixels.set(blonde, 4 * p)
    const mask = dyeMask('Saori', sheet, pixels, width, 'forward')
    assert.ok(mask[hair[0]] > 0)
    assert.ok(hair.every((p) => mask[p] === mask[hair[0]]))
    collars.forEach((p, i) => assert.equal(mask[p], 0, `collar in ${sheet} cell ${points[i][0]}`))
    tint(pixels, mask, { hair: 2, dress: 5 })
    for (const p of hair) assert.ok(pixels[4 * p] < pixels[4 * p + 2])
  }
})

test('a sprite pixel remains one color after dyeing, without modifying Yumi’s resting row', () => {
  const width = 8,
    height = 4
  const data = new Uint8ClampedArray(width * height * 4).fill(131)
  const mask = new Int16Array(width * height)
  const top = (width * height) / 2
  // Two hair highlights, a fabric edge, a sleeve and a nearly transparent edge.
  for (const row of [top, top + width]) {
    mask.set([174, 220, -160, -103, 0, 0, 53, 0], row)
    data[4 * (row + 6) + 3] = 32
    data[4 * (row + 7) + 3] = 0
  }
  const image = { width, height, data } as ImageData
  const before = data.slice(0, top * 4)
  pixelBraids(image, mask, 'rest', 'forward')
  assert.deepEqual(data.slice(0, top * 4), before)
  assert.ok(mask[top] > 0 && mask[top + 2] < 0 && mask[top + 4] === 0)
  assert.equal(data[4 * (top + 6) + 3], 0)
  const colors = new Uint32Array(data.buffer)
  for (const hair of [0, 2, 3]) {
    tint(data, mask, { hair, dress: 6 })
    for (let i = top; i < top + width; i += 2) {
      assert.equal(colors[i], colors[i + 1])
      assert.equal(colors[i], colors[i + width])
      assert.equal(colors[i], colors[i + width + 1])
    }
  }
})

test('the laces and gold star stay clear of both dyes during the forward stride', () => {
  const width = frameWidth * columns,
    height = frameHeight * 3
  for (const style of ['forward', 'back'] as const) {
    const data = new Uint8ClampedArray(width * height * 4)
    const mask = new Int16Array(width * height)
    for (const n of [3, 12, 13]) {
      const { x, y } = cellOrigin(n)
      for (let j = 80; j < 130; j++) {
        const start = (y + j) * width + x + 110
        data.fill(255, 4 * start, 4 * (start + 20))
        mask.fill(-160, start, start + 20)
      }
    }
    pixelBraids({ width, height, data } as ImageData, mask, 'poses', style)
    for (const n of [3, 12, 13]) {
      const { x, y } = cellOrigin(n)
      const row = style === 'forward' ? (n === 13 ? 94 : 96) : n === 13 ? 92 : 90
      const p = (y + row) * width + x + (style === 'forward' ? 114 : 120)
      const sample = () => data.slice(4 * p, 4 * p + 4)
      const original = sample()
      assert.equal(mask[p], 0)
      assert.ok(original[0] > 220 && original[2] < 205)
      tint(data, mask, { hair: 2, dress: 4 }, p, p + 1)
      assert.deepEqual(sample(), original)
    }
  }
})

test('the Wayfarer portrait dyes the cape and braids without changing the neck, eyes or gold clasp', () => {
  const width = 512,
    pixels = new Uint8ClampedArray(width * 600 * 4)
  const at = (x: number, y: number) => y * width + x
  const crown = at(260, 94),
    plait = at(129, 423),
    cape = at(137, 535),
    collar = at(182, 461)
  const skin = [at(257, 438), at(251, 476), at(130, 311), at(386, 311)]
  const gold = [at(258, 529), at(81, 590)]
  const eye = at(204, 282)
  for (const p of [crown, plait, ...skin, ...gold]) pixels.set([248, 192, 114, 255], 4 * p)
  for (const p of [cape, collar, eye]) pixels.set([31, 112, 119, 255], 4 * p)
  const mask = dyeMask('Saori', 'face', pixels, width, 'back')
  assert.ok(mask[plait] > 0 && mask[crown] === mask[plait])
  assert.ok(mask[cape] < 0 && mask[collar] === mask[cape])
  for (const p of [...skin, ...gold, eye]) assert.equal(mask[p], 0)
})
