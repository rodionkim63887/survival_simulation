import type { Palette } from './characters/palette.ts'
import { drawSleep } from './characters/sleep.ts'
import { artFor } from './characters/atlas.ts'
import { modelFor, type Braids } from './characters/motion.ts'
import { face } from './characters/face.ts'
import type { Agent } from '../sim/model.ts'
import { appearance, pen, type Ctx } from './art.ts'

export function expression(a: Agent) {
  const action = a.plan.action
  if (action === 'Rest') return 'Resting'
  if (action === 'Consume') return a.plan.item === 'water' ? 'Drinking' : 'Eating'
  if (action === 'Attack' || action === 'Rob' || action === 'Defend') return 'Fighting'
  if (action === 'Flee' || action === 'Avoid danger' || a.fear > 0.5) return 'Frightened'
  if (a.health < 0.4) return 'Hurt'
  if (a.water < 0.2 || a.food < 0.2) return a.water < a.food ? 'Thirsty' : 'Hungry'
  if (a.energy < 0.2) return 'Exhausted'
  if (action === 'Cooperate' || action === 'Share resources' || action === 'Share information')
    return 'Friendly'
  return 'Alert'
}

// Draw a detailed avatar when available. Retain the small pixel bust for the other models.
export function drawPortrait(
  c: Ctx,
  a: Agent,
  tick: number,
  still = false,
  colors?: Palette,
  braids?: Braids,
) {
  const { model, ink } = appearance(a.id)
  const { o, b, m, h, s, t, k, e, w } = ink
  const { box, oval, pixels } = pen(c)
  const mood = expression(a)
  const sleep = mood === 'Resting',
    fight = mood === 'Fighting',
    scared = mood === 'Frightened'
  const weary = ['Exhausted', 'Hurt', 'Thirsty', 'Hungry'].includes(mood)
  const friendly = mood === 'Friendly'
  const time = still ? 0 : tick + a.id * 7
  const beat = (period: number) => Math.floor(time / period) % 2
  const bob = beat(a.moving ? 2 : sleep ? 9 : 7)
  const shadow = a.id % 7 === 0 ? '#ac5947' : a.id % 3 === 0 ? '#df825d' : '#f29e73'
  const blush = a.id % 7 === 0 ? '#cd6953' : '#f48a73'
  const label = a.name + ' · ' + mood
  if (c.canvas.title !== label) {
    c.canvas.title = label
    c.canvas.setAttribute('aria-label', label)
  }

  const design = modelFor(a)
  const texture = colors && artFor(design, braids)?.face(colors)
  const size = texture ? 256 : 48
  if (c.canvas.width !== size) c.canvas.width = c.canvas.height = size
  if (texture && design !== 'Traveler') return face(c, design, texture, a, mood, tick, still, braids)
  // Sky and distant hills
  const sky = sleep
    ? ['#28325a', '#515481', '#867cb0']
    : fight
      ? ['#763844', '#cb6858', '#ffae65']
      : scared || weary
        ? ['#27415f', '#4a7890', '#92b4b8']
        : ['#27658a', '#5dafbe', '#a6e0ca']
  box(0, 0, 48, 48, sky[0])
  box(0, 10, 48, 38, sky[1])
  box(0, 24, 48, 24, sky[2])
  for (const x of [1, 35]) {
    box(x, 13, 12, 2, '#ffffff50')
    box(x + 2, 11, 6, 2, '#ffffff50')
    oval(x + 3, 44, 15, 12, '#1f4a5d77')
    oval(x + 6, 48, 14, 12, '#18375180')
  }
  c.save()
  c.translate(scared ? beat(1) : 0, bob + (sleep || weary ? 2 : 0))
  // Long hair behind the shoulders, or twin buns
  if (model === 1 || model === 3) {
    oval(24, 28, 18, 17, o)
    box(7, 20, 35, 18, b)
    for (const x of [8, 10, 37, 39]) box(x, 24, 1, 14, m)
  }
  if (model === 4)
    for (const x of [10, 38]) {
      oval(x, 12, 8, 8, o)
      oval(x, 11, 7, 6, b)
      oval(x, 10, 6, 5, m)
      box(x - 3, 7, 4, 2, h)
      box(x - 5, 9, 2, 1, h)
    }
  // Jacket, backpack straps and raised collar
  oval(24, 50, 17, 15, k)
  oval(24, 50, 15, 13, t)
  oval(24, 43, 10, 5, '#3b254555')
  box(20, 38, 9, 13, w)
  box(23, 41, 3, 9, '#bf9e84')
  for (const x of [13, 32]) {
    box(x, 39, 4, 13, k)
    box(x + 1, 41, 2, 10, '#94513c')
    box(x, 44, 4, 2, '#ffc65c')
  }
  box(13, 35, 23, 5, k)
  box(15, 36, 19, 4, t)
  box(17, 39, 15, 2, k)
  box(18, 39, 13, 1, '#ffffff88')
  // Head silhouette, ears and shaded cheeks
  oval(24, 20, 18, 16, o)
  oval(24, 19, 17, 14, b)
  oval(23, 17, 15, 12, m)
  for (const x of [10, 38]) {
    oval(x, 27, 4, 4, o)
    oval(x, 27, 3, 3, s)
    box(x - 1, 27, 3, 2, shadow)
  }
  oval(24, 25, 15, 13, k)
  oval(24, 25, 14, 12, shadow)
  oval(24, 26, 13, 10, s)
  box(12, 21, 25, 8, s)
  const closed = sleep || friendly || (!still && time % 38 === 6)
  const glance = a.moving ? a.facing : 0
  for (const x of [17, 31]) {
    const left = x < 24
    box(x - 2 + (left ? -1 : 1), 30, 4, 1, blush)
    box(x - 1 + (left ? -1 : 1), 31, 2, 1, blush)
    const eyebrow = fight || scared || weary ? 2 : 1
    box(x - 2, 20, 5, 1, b)
    if (fight || scared || weary) box(x + (left === fight ? 1 : -3), fight ? 21 : 19, 3, 1, o)
    if (closed) {
      const y = friendly ? 25 : 27
      box(x - 2, y, 5, 1, e)
      for (const i of [-3, 3]) box(x + i, y + (friendly ? 1 : -1), 1, 1, e)
    } else {
      const y = weary ? 25 : 23
      box(x - 3, y, 7, 29 - y, '#fff7e4')
      box(x - 2 + glance, y, 5, 30 - y, e)
      box(x - 1 + glance, 28, 3, 2, b)
      box(x + glance, 29, 2, 1, h)
      box(x - 3, y - 1, 7, 1, e)
      box(x - 3, y, 7, eyebrow, e)
      box(x + (left ? -4 : 3), y - 1, 2, 1, e)
      box(x - 1 + glance, y, 2, 2, '#fff')
      box(x + 1 + glance, 27, 1, 1, '#fff')
    }
  }
  box(24, 30, 1, 1, shadow)
  if (scared || friendly || mood === 'Eating') {
    oval(24, 33, 2, friendly ? 1 : 2, '#6e3542')
    box(23, 34, 3, 1, '#ff9786')
  } else {
    box(23, 33, 3, 1, '#803f41')
    if (!sleep && !fight) for (const x of [22, 26]) box(x, weary ? 34 : 32, 1, 1, '#803f41')
  }

  // Layered fringe. Each lock narrows to a point towards the face.
  const lock = (x: number, y: number, width: number, length: number, lean: number) => {
    for (let i = 0; i < length; i++) {
      const f = i / length,
        span = Math.ceil(width * (1 - f * f))
      const start = x + Math.round(lean * f) - Math.floor(span / 2)
      box(start, y + i, span, 1, b)
      if (span > 1 && i < length - 2) box(start, y + i, span - 1, 1, m)
    }
  }
  for (const x of [10, 38]) lock(x, 14, 6, 14, x === 10 ? 1 : -1)
  if (model === 0 || model === 2) {
    lock(14, 10, 9, 11, -2)
    lock(19, 9, 10, 10, -2)
    lock(22, 9, 9, 14, 3)
    lock(28, 10, 10, 9, 2)
    lock(33, 10, 8, 11, 3)
    pixels(
      14,
      1,
      model === 0
        ? ['.oooo......oooo', 'oommmo...oommmo', '.obmmmooommmmo.', '..ommmmmmmmmo..', '...mmmmmmmmm...']
        : [
            '..........ooo..',
            '........oommo..',
            '..oooooommmmo..',
            '...ommmmmmmmo..',
            '....mmmmmmmmm..',
          ],
      ink,
    )
  } else if (model === 1) {
    for (const x of [14, 19, 24, 29, 34]) lock(x, 11, 7, 9, x === 24 ? 1 : 0)
  } else {
    lock(20, 9, 14, 12, -6)
    lock(24, 9, 12, 11, -4)
    lock(26, 10, 10, 12, 3)
    lock(32, 10, 9, 11, 4)
  }
  for (const [x, y, n] of [
    [11, 13, 3],
    [14, 11, 5],
    [20, 11, 2],
    [29, 12, 4],
    [34, 14, 2],
  ])
    box(x, y, n, 2, h)
  box(15, 11, 2, 1, '#ffffff98')
  if (model === 3) {
    box(34, 17, 5, 1, '#ffbf44')
    box(35, 19, 4, 1, '#ffbf44')
  }

  if (mood === 'Hurt') {
    box(28, 30, 7, 3, '#ffebcc')
    box(31, 30, 1, 3, '#daac92')
  }
  if (scared || mood === 'Thirsty' || mood === 'Exhausted') {
    pixels(36, 20 + beat(3), ['..w..', '.wcw.', 'wcacw', 'waccw', '.www.'], {
      w: '#efffff',
      c: '#5ecfff',
      a: '#2581cb',
    })
  }
  if (fight || a.plan.action === 'Consume' || a.plan.action === 'Collect') {
    const consuming = a.plan.action === 'Consume'
    const lift = still ? 1 : Number(tick - a.lastDecision >= 2)
    const y = fight ? 40 - 3 * beat(2) : consuming ? 41 - 5 * lift : 43 - bob
    const x = fight ? 11 : consuming ? 25 : 32
    for (const hand of fight ? [x, 37] : [x + 2]) {
      const top = hand === 37 ? 39 + 3 * beat(2) : y
      oval(hand, top + 6, 5, 6, k)
      oval(hand, top + 6, 4, 5, t)
      oval(hand, top + 2, 4, 4, k)
      oval(hand, top + 2, 3, 3, s)
      box(hand - 2, top + 4, 5, 1, shadow)
    }
    if (!fight)
      pixels(
        x - 4,
        y - 5,
        a.plan.item === 'water'
          ? [
              '..kkkkk..',
              '..ktttk..',
              '..kwwwk..',
              '.kwwwwwk.',
              '.kwllllk.',
              '.kwllcck.',
              '.kwcccck.',
              '.klcccck.',
              '..kkkkk..',
            ]
          : [
              '....k.ll.',
              '....kll..',
              '.kkk.kkk.',
              'krrrrrrrk',
              'krwwrrrdk',
              'krrrrrrdk',
              '.krrrrdk.',
              '..kdddk..',
              '...kkk...',
            ],
        { k, t, w, l: '#85e7ed', c: '#428adb', r: '#f34a48', d: '#bf2e4c' },
      )
  }
  c.restore()
  if (sleep) drawSleep(c, 34, 17, 0.6, time)
  if (friendly)
    pixels(38, 4 - beat(3), ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], {
      w,
      r: '#ff7790',
    })
}
