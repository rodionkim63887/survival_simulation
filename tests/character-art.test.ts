import { drawSleep, sleepTrail } from '../src/view/characters/sleep.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { body, cell } from '../src/view/characters/body.ts'
import type { Featured } from '../src/view/characters/atlas.ts'
import type { Pose } from '../src/view/characters/motion.ts'

const directions = [0, 1, 2, 3, 4, -3, -2, -1] as const

// Track canvas transforms so the gear and joins are tested in screen space.
function slices(model: Featured, pose: Pose, sheaths: number[] = []) {
  let origin = 0,
    horizontal = 1,
    y = 0,
    scale = 1
  const stack: [number, number, number, number][] = []
  const draws: {
    flipped: boolean
    x: number
    top: number
    bottom: number
    start: number
    end: number
  }[] = []
  const ctx = {
    save() {
      stack.push([origin, horizontal, y, scale])
    },
    restore() {
      ;[origin, horizontal, y, scale] = stack.pop()!
    },
    scale(sx: number, sy: number) {
      horizontal *= sx
      scale *= sy
    },
    translate(dx: number, dy: number) {
      origin += dx * horizontal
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
      draws.push({
        flipped: horizontal < 0,
        x,
        top,
        bottom: top + h,
        start: y + dy * scale,
        end: y + (dy + dh) * scale,
      })
    },
    rotate() {
      sheaths.push(origin)
    },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    stroke() {},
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
        assert.equal(pose.top, model === 'Yumi' ? 0 : 64)
        assert.equal(pose.x, 64 * (facing === 0 ? 0 : Math.abs(facing) < 3 ? 1 : 2))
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

for (const model of ['Tatsuya', 'Ryota', 'Daisuke', 'Maki', 'Kazuki', 'Akane'] as const) {
  test(model + ' uses one resting cell and keeps both breathing frames grounded', () => {
    const [width, height] =
      model === 'Akane'
        ? [200, 100]
        : model === 'Maki'
          ? [176, 100]
          : model === 'Tatsuya'
            ? [168, 120]
            : [144, 144]
    const png = readFileSync(
      new URL('../src/view/characters/assets/' + model.toLowerCase() + '-rest.png', import.meta.url),
    )
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height])
    for (const facing of directions) {
      const poses = [0, 1].map((frame) => {
        const parts = slices(model, { clip: 'rest', facing, frame })
        assert.equal(parts.length, 1)
        const [p] = parts
        assert.deepEqual([p.x, p.top, p.bottom], [0, 0, height / 2])
        return p
      })
      assert.equal(poses[0].end, poses[1].end)
      assert.notEqual(poses[0].start, poses[1].start)
    }
  })

  test(model + ' keeps interaction cells intact and uses three attack poses in every direction', () => {
    for (const facing of directions) {
      const frames = (clip: Pose['clip'], count = 2) =>
        Array.from({ length: count }, (_, frame) => {
          const parts = slices(model, { clip, facing, frame })
          assert.equal(parts.length, 1)
          const [p] = parts
          assert.equal(p.x % cell.width, 0)
          assert.equal(p.top % cell.height, 0)
          assert.equal(p.bottom - p.top, cell.height)
          const index = (p.top / cell.height) * 9 + p.x / cell.width
          assert.ok(index >= 0 && index < 27)
          return index
        })
      const guard = Math.abs(facing) >= 3 ? 15 : 6
      assert.deepEqual(frames('attack', 4), [guard, guard, guard + 1, guard + 2])
      assert.deepEqual(frames('guard'), [guard, guard])
      assert.equal(frames('gather')[1], frames('eat')[0])
      assert.equal(frames('fill')[1], frames('drink')[0])
    }
  })
}

test('straps stay on the left shoulder while feet alternate in all eight directions', () => {
  for (const model of ['Tatsuya', 'Ryota'] as const)
    for (const facing of directions)
      for (const clip of ['walk', 'run', 'idle'] as const) {
        const feet = new Set<string>()
        for (let frame = 0; frame < (clip === 'idle' ? 2 : 4); frame++) {
          const pose = { clip, facing, frame }
          const parts = slices(model, pose)
          const covers = (row: number) =>
            parts.filter(
              (p) => p.top % cell.height <= row && (p.top % cell.height) + p.bottom - p.top > row,
            )
          const cellOf = (p: (typeof parts)[number]) =>
            Math.floor(p.top / cell.height) * 9 + Math.floor(p.x / cell.width)
          // A profile overlay can cover the original strap.
          const shoulder = covers(95).at(-1)!
          const expected =
            facing === -2
              ? [4]
              : facing === 2
                ? [18, 0, 1, 2, 19]
                : Math.abs(facing) < 2
                  ? [3, 12, 13]
                  : [9, 10]
          assert.ok(expected.includes(cellOf(shoulder)))
          assert.equal(shoulder.flipped, facing === -2)
          const foot = covers(175)[0]
          feet.add(cellOf(foot) + '/' + foot.flipped)
          if (facing === 4) assert.equal(foot.flipped, frame === 3)
        }
        if (clip !== 'idle') assert.ok(feet.size > 1)
      }
})

test('sheathed swords stay on the left hip through turns, long strides and stops', () => {
  for (const model of ['Yumi', 'Saori'] as const)
    for (const facing of directions)
      for (const clip of ['walk', 'run', 'idle'] as const)
        for (let frame = 0; frame < (clip === 'idle' ? 2 : 4); frame++) {
          const hips: number[] = []
          const parts = slices(model, { clip, facing, frame }, hips)
          const profile = parts.some(
            (p) => Math.floor(p.x / 160) === 1 && p.top < 100 && p.bottom >= 165,
          )
          if (profile) {
            // Original left profile includes a scabbard. Only the right profile covers it.
            assert.equal(
              parts.some((p) => Math.floor(p.x / 160) === 2 && p.top === 109),
              facing === 2,
            )
            assert.equal(hips.length, 0)
          } else if (facing === 2) assert.equal(hips.length, 0)
          else {
            assert.equal(hips.length, 1)
            const side = hips[0] - cell.footX
            if (Math.abs(facing) >= 3) assert.ok(side < 0)
            else if (facing === -2 || (facing === -1 && frame % 2 && clip !== 'idle'))
              assert.ok(Math.abs(side) < 6)
            else assert.ok(side > 0)
          }
        }
})

test('two narrow sleep letters animate in place and loop on either side of the character', () => {
  function frame(time: number, side: number) {
    const bars: number[][] = []
    const ctx = {
      save() {},
      restore() {},
      fillRect(x: number, y: number, w: number, h: number) {
        if (w > h && this.fillStyle !== '#19203f') bars.push([x, y, w, h])
      },
      fillStyle: '',
    }
    drawSleep(ctx as unknown as CanvasRenderingContext2D, 0, 0, 1, time, side)
    return bars
  }
  for (const side of [-1, 1]) {
    const bars = frame(0, side)
    assert.equal(bars.length, 4)
    for (const i of [0, 2]) {
      const [x, y, width, height] = bars[i]
      assert.ok(width < bars[i + 1][1] - y + height)
      assert.ok(side < 0 ? x + width <= 0 : x >= 0)
    }
    assert.notDeepEqual(frame(5, side), bars)
    assert.deepEqual(frame(sleepTrail.frames, side), bars)
  }
})

test('Daisuke keeps his clasp on the left, with complete cape backs and alternating rear boots', () => {
  for (const facing of directions)
    for (const clip of ['idle', 'walk', 'run'] as const)
      for (let frame = 0; frame < (clip === 'idle' ? 2 : 4); frame++) {
        const parts = slices('Daisuke', { facing, clip, frame })
        const layer = (row: number) =>
          parts.find(
            (p) => p.top % cell.height <= row && p.bottom - p.top + (p.top % cell.height) > row,
          )!
        const cape = layer(96)
        const index = Math.floor(cape.top / cell.height) * 9 + cape.x / cell.width
        if (Math.abs(facing) <= 1) {
          assert.equal(cape.flipped, false)
          assert.ok((facing === 1 ? [4, 14, 20] : [3, 12, 13]).includes(index))
        } else if (Math.abs(facing) === 2) assert.ok([18, 0, 1, 2, 19].includes(index))
        else if (Math.abs(facing) === 3) assert.ok([5, 11].includes(index))
        else {
          assert.ok(index === 9 || index === 10)
          assert.equal(cape.flipped, false)
          assert.equal(layer(175).flipped, frame === 3)
        }
      }
})

for (const model of ['Maki', 'Kazuki', 'Akane'] as const)
  test(model + ' keeps the upper body intact in all directions', () => {
    for (const facing of directions)
      for (const clip of ['walk', 'run'] as const)
        for (let frame = 0; frame < 4; frame++) {
          const parts = slices(model, { facing, clip, frame })
          const alternateBoot = facing === 4 && frame === 3
          assert.equal(parts.length, alternateBoot ? 2 : 1)
          assert.equal(parts[0].flipped, facing < 0)
          if (alternateBoot) {
            assert.equal(parts[0].end, parts[1].start)
            assert.equal(parts[1].flipped, true)
          }
        }
  })
