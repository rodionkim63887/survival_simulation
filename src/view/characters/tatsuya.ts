import { pen, type Ctx } from '../art.ts'
import type { Pose } from './motion.ts'

const ink = '#2b1b20'

// Local origin is midway between the fists. Leave enough hilt for both
// hands and keep the tip inside the shared sprite cell at full extension.
function greatsword(c: Ctx) {
  const { box, oval } = pen(c)
  box(-24, -6, 44, 12, ink)
  box(-22, -4, 42, 8, '#744335')
  for (let x = -18; x < 18; x += 5) box(x, -4, 2, 8, '#ab7053')
  oval(-23, 0, 6, 7, ink)
  oval(-23, 0, 4, 5, '#cb904d')
  box(-25, -3, 4, 3, '#ffe1a2')
  for (let x = 20; x < 96; x++) {
    const radius = Math.min(8, Math.ceil((96 - x) / 2))
    box(x, -radius - 2, 1, 2 * radius + 4, ink)
    box(x, -radius, 1, radius, '#fff8e6')
    box(x, 0, 1, radius, '#85849a')
    if (radius >= 4) box(x, -radius + 3, 1, radius - 2, '#c3c3cf')
    if (x < 72) box(x, -1, 1, 3, '#69657e')
  }
  box(15, -18, 10, 36, ink)
  box(17, -16, 6, 32, '#c48a4c')
  box(18, -15, 2, 30, '#ffe8b2')
  oval(20, 0, 7, 7, ink)
  oval(20, 0, 5, 5, '#eda957')
  oval(20, 0, 3, 3, '#3c715b')
  box(19, -2, 2, 2, '#dbffce')
}

function grip(c: Ctx, pose: Pose) {
  const { frame, clip, facing } = pose
  const back = Math.abs(facing) >= 3
  const guard = clip === 'guard'
  const swing = guard ? -1.1 + frame * 0.08 : [-1.26, -0.81, 0, 0.68][frame]
  const angle = back
    ? guard
      ? swing
      : [-1.28, -0.99, -0.62, -0.36][frame]
    : swing + (facing === 0 ? 0.18 : 0)
  const x = back ? 23 : guard ? 12 : [4, 9, 13, 11][frame]
  const y = guard ? 111 : [106, 100, 109, 117][frame]
  const { oval, box } = pen(c)
  if (!back) {
    // Bend each arm from its rolled sleeve to a distinct point on the grip.
    for (const side of [1, -1]) {
      const elbow = side > 0 ? 22 : -20
      const dx = x + side * 8 * Math.cos(angle) - elbow
      const dy = y + side * 8 * Math.sin(angle) - 109
      c.save()
      c.translate(elbow, 109)
      c.rotate(Math.atan2(dy, dx))
      const reach = Math.hypot(dx, dy)
      oval(0, 0, 10, 10, ink)
      box(0, -10, reach, 21, ink)
      oval(0, 0, 7, 8, '#b5704e')
      box(0, -8, reach, 17, '#b5704e')
      box(-3, -7, reach + 2, 12, '#efb68b')
      box(0, -6, reach, 5, '#ffdab4')
      c.restore()
    }
  }
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  greatsword(c)
  for (const hand of [-8, 8]) {
    oval(hand, 0, 8, 10, ink)
    oval(hand, 0, 6, 8, '#bc734d')
    oval(hand, -2, 6, 6, '#f6c598')
    box(hand - 4, -6, 7, 3, '#ffe2b8')
    box(hand - 4, 2, 7, 2, '#d48c63')
  }
  c.restore()
}

// His trousers start higher than the dress hems. Use the original walking
// stance for combat so the reference's one-handed sword never shows through.
export function tatsuya(c: Ctx, sheet: CanvasImageSource, pose: Pose, offset: number) {
  const { facing, clip, frame } = pose
  const angle = Math.abs(facing)
  const walking = clip === 'walk' || clip === 'run'
  const armed = clip === 'attack' || clip === 'guard'
  const stride = armed || (walking && frame % 2 === 1 && angle !== 4 && angle !== 0)
  const back = angle >= 3
  const head = [0, 3, 1, 2, 2][angle]
  const base = stride && !back ? 4 : head
  const seam = 151
  function part(index: number, x: number, y: number, w: number, h: number) {
    c.save()
    if (index === 1) c.scale(-1, 1)
    c.drawImage(sheet, index * 160 + x, y, w, h, x - 80, y, w, h)
    c.restore()
  }
  c.save()
  if (armed && back) grip(c, pose)
  if (angle === 3) c.scale(0.9, 1)
  const boots = stride ? 4 : angle === 3 ? 1 : base
  for (const leg of [-1, 1]) {
    const lifted = walking && !stride && (frame < 2 ? 1 : -1) === leg
    c.save()
    c.translate(0, seam)
    c.scale(1, (187 - offset - seam - (lifted ? 6 : 0)) / (187 - seam))
    c.translate(0, -seam)
    part(boots, leg < 0 ? 32 : 80, seam, 48, 187 - seam)
    c.restore()
  }
  const { box, oval } = pen(c)
  if (armed && back) {
    // Elbows point out as the hands move in front of his chest.
    for (const x of [-28, 28]) {
      oval(x, 110, 10, 10, ink)
      oval(x, 110, 7, 7, '#d59165')
      box(x - 6, 106, 12, 6, '#f5c594')
    }
    part(2, 32, 75, 96, 39)
    box(-26, 114, 52, 26, ink)
    part(2, 57, 114, 46, 26)
    part(2, 38, 140, 84, seam - 140)
  } else if (armed) {
    // Keep the cuffs and clear the original hanging forearms at the belt.
    part(4, 34, 75, 92, 30)
    box(-26, 105, 48, 23, ink)
    box(-23, 106, 42, 20, '#664434')
    box(-22, 116, 40, 5, '#855b40')
    part(4, 73, 105, 23, 22)
    part(4, 48, 127, 56, seam - 127)
  } else part(base, 32, 75, 96, seam - 75)
  part(head, 32, 0, 96, 76)
  if (armed && !back) grip(c, pose)
  c.restore()
}
