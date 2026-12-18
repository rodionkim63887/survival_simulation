import { frameWidth, frameHeight, usesFullBody, drawFullBody, drawRest } from './fullBody.ts'
import { pen, type Ctx } from '../art.ts'
import { weapons, type Pose } from './motion.ts'
import { restCell, type Featured } from './atlas.ts'

// The reference strips share the same registration. Foot anchors never move as
// animation cells change. Leave room on either side for extended weapons.
export const cell = { width: frameWidth, height: frameHeight, footX: frameWidth / 2, footY: 192 }
const front = 0,
  profile = 1,
  rear = 2,
  idle = 3,
  stride = 4,
  armed = 5
// Bounds of each boot in its source cell. Keep the sword and shadows out.
const bootsByCell = [
  [62, 80, 80, 100],
  [62, 80, 80, 98],
  [62, 80, 80, 100],
  [61, 81, 81, 104],
  [46, 74, 86, 116],
  [29, 60, 92, 122],
]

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

// One row per character. The resting pose has its own feet and folded limbs,
// so the whole silhouette breathes as one, with the boots on the ground.
function seated(c: Ctx, sheet: CanvasImageSource, model: Featured, angle: number, frame: number) {
  const column = angle === 0 ? 0 : angle <= 2 ? 1 : 2
  const height = 128 - 2 * frame
  c.imageSmoothingEnabled = false
  c.drawImage(
    sheet,
    column * restCell,
    model === 'Yumi' ? 0 : restCell,
    restCell,
    restCell,
    -64,
    1 - height,
    128,
    height,
  )
}

// Trace the inside edge of the original sword. This keeps the knuckles,
// skirt outline and entire front boot when we replace the blade or walk.
function withoutBlade(c: Ctx) {
  c.beginPath()
  c.moveTo(-60, 0)
  c.lineTo(45, 0)
  c.lineTo(45, 101)
  c.lineTo(20, 101)
  c.lineTo(20, 121)
  c.lineTo(23, 129)
  c.lineTo(30, 139)
  c.lineTo(30, 146)
  c.lineTo(34, 149)
  c.lineTo(34, 165)
  c.lineTo(-60, 165)
  c.closePath()
  c.clip()
}

// Same leather sheath as the left profile, seen at a narrower angle.
// The front drawings already include the pouch that covers its top.
function scabbard(c: Ctx, x: number, y: number, pouch: boolean, tilt: number) {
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
  if (pouch)
    pixels(
      -3,
      -2,
      [
        '.ooooo.',
        'odmmllo',
        'omllllo',
        'odmmmoo',
        'oodgodo',
        'odooomo',
        'odmmmmo',
        'odmmmoo',
        '.ooooo.',
      ],
      leather,
    )
  c.restore()
}

function drawDress(
  c: Ctx,
  sheet: CanvasImageSource,
  model: 'Yumi' | 'Saori',
  pose: Pose,
  offset: number,
) {
  const { facing, clip, frame } = pose
  const angle = Math.abs(facing)
  const walking = clip === 'walk' || clip === 'run'
  const guard = clip === 'guard'
  const ready = clip === 'attack' || guard
  const longStep = walking && frame % 2 === 1 && angle !== 0 && angle !== 4
  const useGrip = (ready || (longStep && frame === 1)) && angle < 3
  const base = useGrip
    ? armed
    : longStep && angle < 3
      ? stride
      : [front, idle, profile, rear, rear][angle]
  // Source cells are 160 x 192. Only the profile faces left in the original.
  function part(index: number, x: number, y: number, w: number, h: number, dx = 0, dy = 0) {
    c.save()
    if (index === profile) c.scale(-1, 1)
    c.drawImage(sheet, index * 160 + x, y, w, h, x - 80 + dx, y + dy, w, h)
    c.restore()
  }

  // Keep every hem intact. The horizontal join must be below the lowest
  // ruffle for this particular drawing. Extend only the boots to meet the
  // floor as the body rises, or shorten them when crouching.
  const seam = base === stride || base === armed ? 165 : 170
  const turned = angle === 3
  const boots = turned ? (longStep ? stride : profile) : base
  const bootTop = boots === stride || boots === armed ? 165 : 170
  const lift = walking && !longStep ? (frame === 0 || frame === 3 ? 1 : -1) : 0
  if (turned) {
    c.translate(-3, 0)
    c.scale(0.9, 1)
  }
  const [outerLeft, innerLeft, innerRight, outerRight] = bootsByCell[boots]
  for (const leg of [-1, 1]) {
    const raise = leg === lift ? 5 : 0
    const inset = turned && longStep ? -5 * leg : 0
    const left = leg < 0 ? outerLeft : innerRight
    const right = leg < 0 ? innerLeft : outerRight
    c.save()
    c.translate(inset, seam)
    c.scale(1, (187 - seam - offset - raise) / (187 - bootTop))
    c.translate(0, -bootTop)
    if (model === 'Saori' && boots === stride) {
      // The ground shadow extends past the heels on this cell.
      part(boots, Math.max(48, left), bootTop, right - Math.max(48, left), 183 - bootTop)
      const heel = leg < 0 ? 56 : 92
      part(boots, heel, 183, leg < 0 ? 18 : 17, 4)
    } else part(boots, left, bootTop, right - left, 187 - bootTop)
    c.restore()
  }

  // A rear-facing character grips the weapon on the far side.
  if (ready && angle >= 3) {
    c.save()
    c.translate(32, 128)
    sword(c, model, guard ? -1.15 : [-1.45, -1.22, -0.96, -0.6][frame])
    c.restore()
  }
  c.save()
  if (useGrip) withoutBlade(c)
  // Rear views always use the complete back, including both braids.
  const head = [front, armed, profile, rear, rear][angle]
  const top = head !== base ? 80 : 0
  // The front and idle drawings already have the belt pouch on the
  // wearer's left. Mirror the head and feet independently of the belt.
  c.save()
  if (base === idle && facing < 0) c.scale(-1, 1)
  part(base, 21, top, 118, seam - top)
  c.restore()
  if (top) part(head, 30, 0, 100, 82)
  if (model === 'Saori' && base === idle) part(armed, 38, 76, 22, 34)
  if (model === 'Saori' && head === profile && base !== profile) part(base, 49, 74, 18, 19)
  if (useGrip && !ready) {
    // Continue the folds up to the fist where the sword guard used to be.
    c.translate(0, 2 * 133)
    c.scale(1, -1)
    part(armed, 86, 133, 14, 10)
  }
  c.restore()

  if (!ready) {
    if (base === profile && facing > 0) {
      // The right side faces us. Replace just the exposed leather with
      // matching skirt folds, tracing around the cuff and knuckles.
      c.save()
      c.scale(-1, 1)
      c.beginPath()
      c.moveTo(-16, 109)
      c.lineTo(-4, 109)
      c.lineTo(-4, 119)
      c.lineTo(-8, 125)
      c.lineTo(-6, 133)
      c.lineTo(13, 135)
      c.lineTo(13, 159)
      c.lineTo(-16, 159)
      c.closePath()
      c.clip()
      part(rear, 64, 109, 29, 50)
      c.restore()
    } else if (base !== profile) {
      c.save()
      if (facing < 0) c.scale(-1, 1)
      if (base === rear) scabbard(c, -15, 115, true, 0.12)
      else if (base === front || base === idle) scabbard(c, base === front ? 18 : 20, 123, false, -0.1)
      else if (facing < 0) scabbard(c, base === armed ? 1 : -3, 115, true, -0.23)
      else if (angle === 1) scabbard(c, 16, 120, false, 0.05)
      c.restore()
    }
  }
  if (ready && angle < 3) {
    c.save()
    c.translate(15, 116)
    sword(
      c,
      model,
      guard
        ? -1.15
        : angle === 0
          ? [-1.25, -0.24, 0.73, 1.07][frame]
          : [-1.32, -0.64, 0.05, 0.81][frame],
    )
    c.restore()
    part(armed, 86, 105, 12, 14)
  }
}

export function body(c: Ctx, sheet: CanvasImageSource, model: Featured, pose: Pose) {
  const { facing, clip, frame } = pose
  const angle = Math.abs(facing)
  c.save()
  c.translate(cell.footX, cell.footY)
  if (facing < 0 && !(model === 'Daisuke' && clip === 'rest')) c.scale(-1, 1)
  if (clip === 'rest') {
    if (usesFullBody(model)) drawRest(c, sheet, model, frame)
    else seated(c, sheet, model, angle, frame)
    c.restore()
    return
  }
  const walking = clip === 'walk' || clip === 'run'
  const attack = clip === 'attack',
    guard = clip === 'guard'
  const gather = clip === 'gather' || clip === 'fill'
  const consume = clip === 'eat' || clip === 'drink'
  const lean = clip === 'hit' ? [-7, -3][frame] : attack ? [-3, 0, 7, 3][frame] : 0
  const bounce = walking && frame % 2 === 0 ? (clip === 'run' ? 6 : 4) : 0
  const offset = gather ? 5 + frame * 5 : guard ? 4 + frame * 2 : clip === 'idle' ? frame * 2 : -bounce
  if (usesFullBody(model)) {
    drawFullBody(c, sheet, model, pose)
    c.translate(0, -187)
  } else {
    c.translate(lean, offset - 187)
    drawDress(c, sheet, model, pose, offset)
  }
  if (!usesFullBody(model) && (consume || gather)) {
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
  c.restore()
}
