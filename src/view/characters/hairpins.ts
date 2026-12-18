import type { Ctx } from '../art.ts'
import type { Facing } from './motion.ts'

// Front views keep Yumi's original clips. On the angled drawings the
// pins are painted above the far eye. Extend the hair shading into
// them once in the dye mask, then place them above the visible left ear.
// Source pin corner and left temple in unmirrored sheet coordinates.
// The temple follows the ear, even when a lunge shifts the head forward.
type Placement = [sourceX: number, sourceY: number, templeX: number, templeY: number]
// prettier-ignore
const pins: Partial<Record<number | 'rest', Placement>> = {
  0: [139,38,118,42], 1: [145,37,118,42], 2: [139,38,118,42],
  4: [144,37,104,40], 5: [152,36,137,41], 6: [146,36,109,43],
  7: [127,44,88,48], 8: [149,33,114,40], 11: [155,41,141,46],
  14: [159,41,115,44], 15: [146,34,145,40], 16: [147,40,148,45],
  17: [150,37,150,42], 18: [138,36,121,40], 19: [152,43,128,46],
  20: [147,38,104,41], 21: [180,67,140,68], 22: [141,32,102,39],
  23: [146,33,105,39], 24: [184,69,144,69], 25: [146,31,107,39],
  26: [144,26,111,40],
  rest: [218,37,175,41],
}

export function pinShade(index: number | 'rest', x: number, y: number) {
  const pin = pins[index]
  if (!pin) return 0
  const dx = x - pin[0],
    dy = y - pin[1]
  if (dx < -2 || dx > 15 || dy < -1 || dy > 19) return 0
  const along = dx - 0.23 * dy
  if (along < -3.5 || along > 11.5 || dy + dx * 0.35 > 19.5 || dy + dx * 0.35 < 0.5) return 0
  return Math.round(178 - 0.72 * (along + 1) ** 2 - 1.5 * dy)
}

// Draw the two enamel pins just above the visible ear.
function templePins(c: Ctx, x: number, y: number) {
  c.save()
  c.translate(x, y)
  for (const dy of [0, 8]) {
    c.beginPath()
    c.moveTo(-6, dy - 2)
    c.lineTo(5, dy + 2)
    c.strokeStyle = '#41253a'
    c.lineWidth = 8
    c.stroke()
    c.strokeStyle = '#fff1d4'
    c.lineWidth = 4.5
    c.stroke()
  }
  c.restore()
}

export function drawPins(c: Ctx, index: number | 'rest', facing: Facing) {
  // The left temple remains visible from the rear-left diagonal.
  if (facing >= 2) return
  const pin = pins[index]
  if (!pin) return
  const center = index === 'rest' ? 192 : 120
  if (facing >= 0) {
    if (index === 4 || index === 14 || index === 20 || index === 'rest') {
      c.save()
      c.scale(-1, 1)
      templePins(c, center - pin[0] - 5, pin[1] + 4)
      c.restore()
    }
    return
  }
  templePins(c, pin[2] - center, pin[3])
}
