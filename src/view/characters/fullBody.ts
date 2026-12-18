import type { Ctx } from '../art.ts'
import type { Model, Pose } from './motion.ts'

// Each model with full-body drawings has its own single resting pose.
const restingSizes = { Tatsuya: [168, 120], Ryota: [144, 144] } as const
export function usesFullBody(model: Model): model is keyof typeof restingSizes {
  return model in restingSizes
}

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

export function poseOrigin(pose: Pose) {
  const index = drawing(pose)
  return { x: (index % columns) * frameWidth, y: Math.floor(index / columns) * frameHeight }
}

export function drawFullBody(c: Ctx, sheet: CanvasImageSource, pose: Pose) {
  const { clip, facing, frame } = pose
  const { x, y } = poseOrigin(pose)
  const moving = clip === 'walk' || clip === 'run'
  const recoil = clip === 'hit' ? [-7, -3][frame] : 0
  const windup = clip === 'attack' && frame === 1 ? -4 : 0
  const lift = moving && frame % 2 === 0 ? (clip === 'run' ? 5 : 2) : 0
  const breath = clip === 'idle' || clip === 'guard' ? frame * 2 : 0
  c.save()
  if (moving && facing === 4 && frame === 3) c.scale(-1, 1)
  c.drawImage(
    sheet,
    x,
    y,
    frameWidth,
    frameHeight,
    -frameWidth / 2 + recoil + windup,
    -192 - lift + breath,
    frameWidth,
    frameHeight - breath,
  )
  c.restore()
}
