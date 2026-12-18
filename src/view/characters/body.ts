import { drawPins } from './hairpins.ts'
import { frameWidth, frameHeight, drawFullBody, drawRest } from './fullBody.ts'
import { pen, type Ctx } from '../art.ts'
import type { Pose } from './motion.ts'
import { restCell, type Featured } from './atlas.ts'

// The pose sheets share the same registration. Foot anchors never move as
// animation cells change. Leave room on either side for extended weapons.
export const cell = { width: frameWidth, height: frameHeight, footX: frameWidth / 2, footY: 192 }
// One row per character. The resting pose has its own feet and folded limbs,
// so the whole silhouette breathes as one, with the boots on the ground.
function seated(c: Ctx, sheet: CanvasImageSource, model: 'Yumi' | 'Saori', { facing, frame }: Pose) {
  const angle = Math.abs(facing)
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
  if (model === 'Yumi' && column === 1) {
    c.translate(0, 1 - height)
    c.scale(1, height / 128)
    drawPins(c, 'rest', facing)
  }
}

export function body(c: Ctx, sheet: CanvasImageSource, model: Featured, pose: Pose) {
  const { facing, clip, frame } = pose
  c.save()
  // Keep the braid sprites on sharp pixels during breathing and recoil.
  if (model === 'Saori') c.imageSmoothingEnabled = false
  c.translate(cell.footX, cell.footY)
  if (facing < 0 && !(model === 'Daisuke' && clip === 'rest')) c.scale(-1, 1)
  if (clip === 'rest') {
    if (model === 'Yumi' || model === 'Saori') seated(c, sheet, model, pose)
    else drawRest(c, sheet, model, frame)
    c.restore()
    return
  }
  drawFullBody(c, sheet, model, pose)
  if (clip === 'offer') {
    c.save()
    c.translate(30, -119 - frame * 5)
    c.scale(3, 3)
    pen(c).pixels(0, 0, ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], {
      r: '#cf545e',
      w: '#fff9da',
    })
    c.restore()
  }
  c.restore()
}
