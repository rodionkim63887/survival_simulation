import { drawPins } from './hairpins.ts'
import { pen, type Ctx } from '../art.ts'
import type { Featured } from './atlas.ts'
import type { Pose } from './motion.ts'

// Yumi and Saori have separate seated views on a shared sheet.
const restingSizes = {
  Tatsuya: [168, 120],
  Ryota: [144, 144],
  Daisuke: [144, 144],
  Kazuki: [144, 144],
  Maki: [176, 100],
  Akane: [200, 100],
} as const

export function drawRest(
  c: Ctx,
  sheet: CanvasImageSource,
  model: keyof typeof restingSizes,
  frame: number,
) {
  const [width, height] = restingSizes[model]
  const breathing = height - 2 * frame
  c.imageSmoothingEnabled = false
  c.drawImage(sheet, 0, 0, width / 2, height / 2, -width / 2, 2 - breathing, width, breathing)
}

// Three rows of nine whole drawings, registered at the soles. The back
// views have their own combat poses so the weapon passes behind the body.
export const frameWidth = 240
export const frameHeight = 208
export const columns = 9
const idle = [3, 4, 18, 5, 9]
const steps = [
  [3, 12, 3, 13],
  [4, 14, 4, 20],
  [18, 0, 1, 2],
  [5, 11, 5, 11],
  [9, 10, 9, 10],
]

function drawing({ clip, facing, frame }: Pose) {
  const angle = Math.abs(facing)
  switch (clip) {
    case 'walk':
    case 'run':
      if (clip === 'run' && angle === 2 && frame === 1) return 19
      return steps[angle][frame]
    case 'attack':
      return (angle >= 3 ? 15 : 6) + [0, 0, 1, 2][frame]
    case 'guard':
      return angle >= 3 ? 15 : 6
    case 'gather':
    case 'fill':
      return (clip === 'gather' ? 21 : 24) + frame
    case 'eat':
    case 'drink':
      return (clip === 'eat' ? 22 : 25) + frame
    default:
      return idle[angle]
  }
}

// Keep the strap on the wearer's left shoulder. The diagonal drawings
// disagree about which shoulder carries the bag, even before mirroring.
export function poseCells(model: Featured, pose: Pose) {
  const { facing, clip, frame } = pose
  const index = drawing(pose)
  if (model !== 'Tatsuya' && model !== 'Ryota' && model !== 'Daisuke') return [index]
  const moving = clip === 'walk' || clip === 'run'
  if (!moving && clip !== 'idle' && clip !== 'offer' && clip !== 'hit') return [index]
  const angle = Math.abs(facing)
  const step = moving ? frame : 0
  // Daisuke has a cape instead of a shoulder strap. Keep the original
  // cape motion except where mirroring would put the clasp on his right.
  if (model === 'Daisuke') {
    if (facing !== -1) return [index]
    // Use the narrower stride beneath the front hem on both long steps.
    return [index === 14 ? 20 : index, steps[0][(4 - step) % 4]]
  }
  if (angle === 1) return [index, steps[0][facing < 0 ? (4 - step) % 4 : step]]
  if (angle === 3) return [index, steps[4][step]]
  if (facing === -2) return [index, 4]
  return [index]
}

export function cellOrigin(index: number) {
  return { x: (index % columns) * frameWidth, y: Math.floor(index / columns) * frameHeight }
}

// Position the closed smile on each visible face before the sprite is
// mirrored. The same cells keep their original expression for other actions.
const akaneSmiles: Partial<Record<number, [left: number, top: number, width: number]>> = {
  3: [114, 81, 14],
  12: [112, 80, 14],
  13: [112, 80, 14],
  4: [122, 81, 12],
  14: [136, 87, 12],
  20: [122, 81, 12],
  18: [134, 81, 6],
  0: [138, 80, 6],
  1: [137, 81, 6],
  2: [138, 80, 6],
  19: [146, 86, 6],
}

function closedSmile(c: Ctx, index: number) {
  const mouth = akaneSmiles[index]
  if (!mouth) return
  const [left, y, width] = mouth
  const x = left - frameWidth / 2
  c.fillStyle = '#f6b475'
  c.fillRect(x, y, width, width === 6 ? 3 : 5)
  // Antialias the smile at sprite resolution, keeping the surrounding pixels crisp.
  c.beginPath()
  if (width === 6) {
    c.moveTo(x + 0.5, y + 1.3)
    c.quadraticCurveTo(x + 2, y + 2.6, x + 5.5, y + 2.3)
  } else {
    c.moveTo(x + 1.5, y + 2.2)
    c.bezierCurveTo(x + 4, y + 4, x + width - 3, y + 4.3, x + width - 0.8, y + 0.7)
  }
  c.strokeStyle = '#995440'
  c.lineWidth = 1
  c.lineCap = 'round'
  c.stroke()
}

function scabbard(c: Ctx, x: number, y: number, tilt: number) {
  c.save()
  c.translate(x, y)
  c.scale(2, 2)
  const { pixels, box } = pen(c)
  const leather = { o: '#301e21', d: '#49302b', m: '#775041', l: '#986e53', g: '#d8a05e' }
  c.save()
  c.rotate(tilt)
  box(-2, 0, 5, 14, leather.o)
  box(-1, 0, 3, 14, leather.m)
  box(-1, 0, 1, 14, leather.d)
  box(1, 0, 1, 9, leather.l)
  pixels(-1, 14, ['ogo', '.o.'], leather)
  c.restore()

  pixels(
    -3,
    -2,
    ['.ooooo.', 'odmmllo', 'omllllo', 'odmmmoo', 'oodgodo', 'odooomo', 'odmmmmo', 'odmmmoo', '.ooooo.'],
    leather,
  )
  c.restore()
}

// Project the left hip separately from the mirrored art. In right profile
// the dress hides the sheath. The pouch sits just below the moving belt.
function dressGear(c: Ctx, { facing }: Pose, index: number) {
  if (facing === 2) return
  if (facing < 0) c.scale(-1, 1)
  const height = index === 10 ? 113 : index === 11 ? 115 : index === 19 ? 129 : 126
  if (Math.abs(facing) >= 3) scabbard(c, facing === -3 ? -12 : -21, height, 0.14)
  else if (facing === -2) scabbard(c, 3, height + (index === 18 || index === 1 ? 11 : 0), -0.36)
  else scabbard(c, facing === -1 ? 11 : 21, height, -0.13)
}

export function drawFullBody(c: Ctx, sheet: CanvasImageSource, model: Featured, pose: Pose) {
  const { clip, facing, frame } = pose
  const [index, torso] = poseCells(model, pose)
  const moving = clip === 'walk' || clip === 'run'
  const recoil = clip === 'hit' ? [-7, -3][frame] : 0
  const windup = clip === 'attack' && frame === 1 ? -4 : 0
  const lift = moving && frame % 2 === 0 ? (clip === 'run' ? 5 : 2) : 0
  const breath = clip === 'idle' || clip === 'guard' ? frame * 2 : 0
  c.save()
  c.translate(recoil + windup, -192 - lift + breath)
  if (breath) c.scale(1, (frameHeight - breath) / frameHeight)
  function part(id: number, top: number, end: number, scale = 1) {
    const { x, y } = cellOrigin(id)
    c.save()
    c.scale(scale, 1)
    c.drawImage(sheet, x, y + top, frameWidth, end - top, -frameWidth / 2, top, frameWidth, end - top)
    c.restore()
  }
  if (torso !== undefined) {
    if (model === 'Daisuke') {
      // Face left without reversing the fastening of his cape.
      part(index, index === 4 ? 148 : 138, frameHeight)
      part(torso, 78, 149, -0.94)
      part(index, 0, 82)
    } else if (facing === -2) {
      // In left profile the strap crosses the near sleeve. Use the
      // matching shoulder from cell 4, keeping the original arm swing.
      part(index, 0, frameHeight)
      const extended = index === 0 || index === 19 || index === 2
      c.save()
      c.translate(index === 19 ? -4 : index === 18 ? 4 : 0, index === 19 ? 3 : 0)
      c.scale(0.84, 1)
      c.beginPath()
      c.moveTo(-34, 80)
      c.lineTo(-12, 80)
      c.lineTo(19, 92)
      c.lineTo(21, 116)
      c.lineTo(extended ? -12 : 0, 116)
      c.lineTo(-11, 99)
      c.lineTo(-34, 100)
      c.closePath()
      c.clip()
      part(torso, 80, 118)
      c.restore()

      // Ryota's long strides expose the opposite hip beneath his elbow.
      // Continue the plain tunic from the same donor down to the trim.
      if (model === 'Ryota' && extended) {
        const { x, y } = cellOrigin(torso)
        const left = index === 19 ? -23 : -19
        c.drawImage(sheet, x + 105, y + 118, 14, 26, left, 119, 21, 24)
      }
    } else {
      // Keep the directional head, jaw and legs. The front/back tunic
      // supplies the matching arm swing and overlaps the thighs.
      part(index, index === 11 ? 144 : index === 5 ? 152 : 149, frameHeight)
      part(torso, 78, index === 5 ? 152 : 150, Math.sign(facing) * 0.94)
      part(index, 0, 79)
      if (Math.abs(facing) === 1) {
        const { x, y } = cellOrigin(index)
        c.drawImage(sheet, x + 112, y + 79, 38, 6, -8, 79, 38, 6)
      }
    }
  } else if (moving && facing === 4 && frame === 3) {
    // Alternate the trailing foot below the hem, leaving the pack in place.
    const hem = model === 'Kazuki' || model === 'Akane' ? 134 : 152
    part(index, 0, hem)
    part(index, hem, frameHeight, -1)
  } else part(index, 0, frameHeight)
  if (model === 'Yumi') drawPins(c, index, facing)
  if (
    (model === 'Yumi' || model === 'Saori') &&
    (moving || clip === 'idle' || clip === 'offer' || clip === 'hit')
  )
    dressGear(c, pose, index)
  if (model === 'Akane' && (clip === 'idle' || moving)) closedSmile(c, index)
  c.restore()
}
