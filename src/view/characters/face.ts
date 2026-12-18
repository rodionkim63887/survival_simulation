import { drawSleep } from './sleep.ts'
import type { Ctx } from '../art.ts'
import type { Agent } from '../../sim/model.ts'
import type { Featured } from './atlas.ts'
import type { Braids } from './motion.ts'
import type { expression } from '../portrait.ts'

// The supplied avatar cells use different facial landmarks. Keep hair, pins,
// ribbons and clothing fixed while replacing only the expression features.
const landmarks = {
  Yumi: { center: 231, eye: 232, gap: 60, lid: 300, mouth: [232, 387], skin: '#ffe5cf' },
  Saori: { center: 256, eye: 260, gap: 56, lid: 282, mouth: [257, 362], skin: '#ffe4cb' },
  Maki: { center: 256, eye: 257, gap: 67, lid: 289, mouth: [257, 378], skin: '#ffead8' },
  Akane: { center: 234, eye: 231, gap: 57, lid: 317, mouth: [238, 393], skin: '#f7be98' },
  Kazuki: { center: 254, eye: 254, gap: 56, lid: 273, mouth: [254, 370], skin: '#ffe5ce' },
  Tatsuya: { center: 251, eye: 251, gap: 54, lid: 264, mouth: [253, 367], skin: '#f6c194' },
  Daisuke: { center: 258, eye: 259, gap: 58, lid: 281, mouth: [260, 385], skin: '#ffead6' },
  Ryota: { center: 259, eye: 259, gap: 57, lid: 290, mouth: [261, 385], skin: '#ffe9d5' },
}

export function face(
  c: Ctx,
  model: Featured,
  texture: CanvasImageSource,
  a: Agent,
  mood: ReturnType<typeof expression>,
  tick: number,
  still: boolean,
  braids?: Braids,
) {
  const features = landmarks[model]
  const ryota = model === 'Ryota',
    narrowEyes = model === 'Tatsuya' || model === 'Daisuke',
    yumi = model === 'Yumi',
    rest = mood === 'Resting',
    smile = mood === 'Friendly',
    fear = mood === 'Frightened',
    fight = mood === 'Fighting'
  const tired = ['Hungry', 'Thirsty', 'Hurt', 'Exhausted'].includes(mood)
  const time = still ? 0 : tick + 7 * a.id
  const beat = (n: number) => Math.floor(time / n) % 2
  const closed = rest || smile || (!still && time % 39 === 4)
  const sky = c.createLinearGradient(0, 0, 0, 256)
  sky.addColorStop(0, rest ? '#25274a' : fight ? '#702d48' : yumi ? '#63547f' : '#4e795f')
  sky.addColorStop(1, rest ? '#8a80ae' : fight ? '#efab69' : yumi ? '#d5c7e2' : '#e5d299')
  c.fillStyle = sky
  c.fillRect(0, 0, 256, 256)
  c.save()
  c.translate(128 + (fear ? beat(1) * 2 : 0), 4 + beat(a.moving ? 2 : 8) * 2 + (tired ? 4 : 0))
  // Leave the star clasp in frame even at the bottom of the idle motion.
  const scale = braids === 'back' ? 0.432 : 0.455
  c.scale(scale, scale)
  c.translate(-features.center, 0)
  c.drawImage(texture, 0, 0)
  const ink = '#361e2e',
    skin = features.skin
  const stroke = (color: string, width: number, ...pts: number[]) => {
    c.beginPath()
    c.moveTo(pts[0], pts[1])
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  for (const sign of [-1, 1]) {
    const x = features.eye + sign * features.gap
    const y = features.lid
    if (closed || tired) {
      c.fillStyle = skin
      if (model === 'Kazuki') {
        // Confine eyelid changes to the inside of each round lens.
        c.save()
        c.beginPath()
        c.arc(x, y + 5, 36, 0, 2 * Math.PI)
        c.clip()
        c.fillRect(x - 36, y - 24, 72, closed ? 45 : 19)
      } else if (narrowEyes) c.fillRect(x - 43, y - 19, 88, closed ? 40 : 16)
      else if (ryota) c.fillRect(x - 36, y - 27, 72, closed ? 57 : 22)
      else if (model === 'Akane') c.fillRect(x - 38, y - 32, 76, closed ? 61 : 28)
      else if (model === 'Maki') c.fillRect(x - 39, y - 36, 78, closed ? 74 : 31)
      else c.fillRect(x - 38, y - 34, 76, closed ? 71 : 29)
      const curve = smile ? -8 : 6
      const lid = y + (closed ? 11 : -4)
      stroke(ink, 9, x - 32, lid, x - 13, lid + curve, x + 17, lid + curve, x + 31, lid)
      if (model === 'Kazuki') c.restore()
    }
    if (fight || fear) {
      const brow = y - (narrowEyes ? 34 : 38)
      stroke(ink, 10, x - sign * 24, brow + (fight ? 14 : -6), x + sign * 24, brow + (fight ? -5 : 13))
    }
  }
  const [x, y] = features.mouth
  if (model === 'Saori' && mood === 'Alert') {
    // Replace the source smile with a subtle curve that tapers at the corners.
    c.fillStyle = skin
    c.fillRect(x - 23, y - 7, 50, 15)
    c.fillStyle = '#b76f64'
    c.beginPath()
    c.moveTo(x - 22, y - 2)
    c.quadraticCurveTo(x + 2, y + 2, x + 26, y - 2)
    c.quadraticCurveTo(x + 2, y + 9, x - 22, y - 2)
    c.fill()
  } else if (smile || (rest && model !== 'Akane') || tired || fight || fear || mood === 'Eating') {
    c.fillStyle = skin
    if (narrowEyes || ryota) c.fillRect(x - 36, y - 7, 72, 20)
    else c.fillRect(x - 28, y - 10, 56, 25)
    if (fear || mood === 'Eating') {
      c.fillStyle = '#873347'
      c.beginPath()
      c.ellipse(x, y, 13, 16, 0, 0, Math.PI * 2)
      c.fill()
    } else stroke('#66343b', 5, x - 20, y, x, y + (smile ? 10 : tired ? -5 : 0), x + 20, y)
  }
  if (mood === 'Hurt') stroke('#e4ac84', 22, x + 51, y - 4, x + 91, y - 25)
  if (mood === 'Thirsty' || fear || mood === 'Exhausted') {
    c.fillStyle = '#84dcfc'
    c.beginPath()
    c.ellipse(x + 93, y - 83 + beat(4) * 7, 9, 17, 0, 0, Math.PI * 2)
    c.fill()
  }
  if (mood === 'Eating' || mood === 'Drinking') {
    const lift = still || tick - a.lastDecision >= 2
    c.translate(x + 12, y + (lift ? 57 : 150))
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    if (mood === 'Drinking') {
      rect(ink, -32, -54, 64, 116)
      rect('#519ac0', -26, -46, 52, 102)
      rect('#bef5ff', -20, -32, 8, 50)
      rect('#e5bd75', -23, -60, 46, 13)
    } else {
      rect('#667f37', -3, -63, 36, 21)
      c.fillStyle = '#da4136'
      c.beginPath()
      c.arc(0, 0, 48, 0, Math.PI * 2)
      c.fill()
      rect('#ffab72', -26, -29, 14, 14)
    }
  }
  c.restore()
  if (rest) drawSleep(c, 183, 87, 3.1, time)
}
