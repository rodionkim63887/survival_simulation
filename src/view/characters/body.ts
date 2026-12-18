import { pen, type Ctx } from '../art.ts'
import { weapons, type Pose } from './motion.ts'
import type { Featured } from './atlas.ts'

// Both reference strips share the same registration. Foot anchors never move as
// animation cells change. Leave room on either side for extended weapons.
export const cell = { width: 240, height: 208, footX: 120, footY: 192 }
const front = 0,
  profile = 1,
  rear = 2,
  idle = 3,
  stride = 4,
  armed = 5

function sword(c: Ctx, model: Featured, angle: number) {
  const rapier = weapons[model] === 'Rapier'
  const { box } = pen(c)
  const length = rapier ? 78 : 65
  const guard = rapier ? '#eebe77' : '#d1b384'
  c.save()
  c.rotate(angle)
  box(-12, -4, 27, 8, '#301d20')
  box(-11, -2, 24, 4, '#814934')
  box(-13, -3, 4, 6, guard)
  for (let x = 10; x < length; x++) {
    const r = Math.min(rapier ? 3 : 6, Math.ceil((length - x) / 2))
    box(x, -r - 2, 1, 2 * r + 4, '#2a1e2b')
    box(x, -r, 1, r, '#fcf6e7')
    box(x, 0, 1, r, '#918da1')
    if (!rapier && x < length - 9) box(x, 0, 1, 2, '#cac1b6')
  }
  box(7, -13, 7, 26, '#35202a')
  box(9, -11, 3, 22, guard)
  if (rapier) for (const y of [-12, 9]) box(11, y, 6, 3, guard)
  box(7, -4, 7, 8, '#51323c')
  box(9, -2, 3, 4, rapier ? '#d4a0ed' : '#bde58a')
  c.restore()
}

export function body(c: Ctx, sheet: CanvasImageSource, model: Featured, pose: Pose) {
  const { facing, clip, frame } = pose
  const angle = Math.abs(facing),
    side = angle === 2,
    diagonal = angle === 1,
    away = angle >= 3
  const walking = clip === 'walk' || clip === 'run',
    fast = clip === 'run'
  const attack = clip === 'attack',
    guard = clip === 'guard',
    ready = attack || guard
  const rest = clip === 'rest',
    gather = clip === 'gather' || clip === 'fill',
    consume = clip === 'eat' || clip === 'drink'
  const step = walking ? [0, 1, 0, -1][frame] : 0
  const down = rest ? 21 : gather ? 6 + frame * 6 : guard ? 4 + frame * 2 : 0
  const bounce = walking ? (step ? 0 : fast ? 7 : 4) : clip === 'idle' ? frame * 2 : 0
  const offset = down - bounce
  const lean = clip === 'hit' ? [-7, -3][frame] : attack ? [-3, 0, 7, 3][frame] : 0
  c.save()
  c.translate(cell.footX, cell.footY - 187)
  if (facing < 0) c.scale(-1, 1)
  // All coordinates below are local to a 160 x 192 source pose facing right.
  function part(index: number, x: number, y: number, w: number, h: number, dx = 0, dy = 0) {
    c.drawImage(sheet, index * 160 + x, y, w, h, x - 80 + dx, y + dy, w, h)
  }
  const inProfile = side || angle === 3
  const longStep = !!step && angle !== 0 && angle !== 4
  const reach = longStep && !away && step === 1
  const base =
    (ready && !away) || reach
      ? armed
      : longStep || diagonal
        ? stride
        : inProfile
          ? profile
          : away
            ? rear
            : front
  // A left-facing profile is the one exceptional orientation in the source.
  function section(index: number, top: number, bottom: number, dx = 0, dy = 0) {
    c.save()
    if (index === profile) c.scale(-1, 1)
    part(index, 21, top, 118, bottom - top, dx, dy)
    c.restore()
  }
  // Swap the foot in contact with the ground. Overlap the hem by a few
  // pixels so the raised leg stays attached even during a running stride.
  const boots = base === stride && !longStep ? front : base
  if (!rest) {
    if (boots === profile) section(profile, 161, 189)
    else
      for (const i of [-1, 1]) {
        const lift =
          walking && (frame === 0 ? i === 1 : frame === 2 ? i === -1 : !longStep && i === step) ? 6 : 0
        const spread = longStep && fast && boots === stride ? 2 * i : 0
        const start = boots === armed ? 151 : boots === stride ? 155 : 160
        const end = boots === armed ? 115 : 126
        part(boots, i < 0 ? 22 : 80, start, i < 0 ? 58 : end - 80, 189 - start, spread + lean, -lift)
      }
  }
  c.save()
  c.translate(lean, offset)
  if (base === armed) {
    // The atlas includes a blade in the recovery pose. Keep only the grip,
    // then draw the model's weapon at the current point along its arc.
    c.save()
    c.beginPath()
    c.moveTo(-58, 0)
    c.lineTo(40, 0)
    c.lineTo(40, 100)
    c.lineTo(16, 115)
    c.lineTo(29, 155)
    c.lineTo(-58, 155)
    c.closePath()
    c.clip()
    section(armed, 0, 155)
    c.restore()
    if (angle === 0) section(front, 0, 78)
    else if (reach) section(side ? profile : idle, 0, 76)
  } else if (angle === 3) {
    // Combine turned shoulders with the back view, retaining a sliver of cheek.
    section(base, 60, 166)
    section(rear, 0, 80, -3)
    if (model === 'Saori') part(rear, 48, 68, 19, 42, -4)
  } else if (diagonal) {
    section(stride, 71, 165)
    section(idle, 0, 76, 2)
  } else if (side && longStep) {
    section(stride, 70, 165)
    section(profile, 0, 77)
  } else {
    section(base, 0, 166)
  }
  if (ready) {
    c.save()
    c.translate(15, 116)
    sword(
      c,
      model,
      guard
        ? -1.15
        : angle === 0
          ? [-1.25, -0.24, 0.73, 1.07][frame]
          : away
            ? [-1.6, -1.35, -0.96, -0.6][frame]
            : [-1.32, -0.64, 0.05, 0.81][frame],
    )
    c.restore()
    part(armed, 86, 105, 12, 14)
  }
  if (consume || gather) {
    const { box, oval } = pen(c)
    c.save()
    const handX = consume ? (frame ? 6 : 24) : 32
    const handY = consume ? (frame ? 78 : 104) : 132
    c.translate(handX, handY)

    if (clip === 'drink' || clip === 'fill') {
      box(-6, -15, 13, 20, '#312338')
      box(-4, -11, 9, 13, '#4f95af')
      box(-3, -10, 2, 8, '#e3faff')
      box(-4, -16, 9, 4, '#b48756')
    } else {
      oval(0, -5, 10, 10, '#4d2829')
      oval(0, -5, 8, 8, '#c34539')
      box(-5, -10, 4, 4, '#ffb390')
      oval(4, -16, 4, 2, '#799551')
    }
    c.restore()
  }
  if (clip === 'offer') {
    c.save()
    c.translate(30, 68 - frame * 5)
    c.scale(3, 3)
    pen(c).pixels(0, 0, ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], {
      r: '#cf545e',
      w: '#fff9da',
    })
    c.restore()
  }
  if (rest) {
    pen(c).pixels(27, 14 - frame * 5, ['wwwwww', '....ww', '...ww.', '..ww..', '.ww...', 'wwwwww'], {
      w: '#ffffff',
    })
  }
  c.restore()
  c.restore()
}
