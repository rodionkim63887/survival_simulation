import { drawSleep, sleepTrail } from './sleep.ts'
import type { Identity } from '../../sim/model.ts'
import { pen, surface, tree } from '../art.ts'
import { isReclining, modelFor, weapons, type Braids, type Clip, type Pose } from './motion.ts'
import { cell } from './body.ts'

const directions = [
  'Front',
  'Front-left',
  'Left',
  'Rear-left',
  'Back',
  'Rear-right',
  'Right',
  'Front-right',
]
const angles = [0, -1, -2, -3, 4, 3, 2, 1] as const
const clips: Record<Clip, [string, number, number]> = {
  idle: ['Idle', 2, 700],
  walk: ['Walk', 4, 200],
  run: ['Run', 4, 110],
  attack: ['Attack', 4, 205],
  guard: ['Defend', 2, 380],
  hit: ['Recoil', 2, 290],
  rest: ['Rest', sleepTrail.frames, 100],
  gather: ['Gather', 2, 440],
  fill: ['Fill bottle', 2, 440],
  eat: ['Eat', 2, 500],
  drink: ['Drink', 2, 500],
  offer: ['Share', 2, 450],
}

function backdrop() {
  const ctx = surface(160, 104),
    { box, oval } = pen(ctx)
  box(0, 0, 160, 104, '#92cad0')
  box(0, 18, 160, 63, '#b4dcd0')
  box(0, 38, 160, 51, '#d3e5be')
  for (const x of [21, 121]) {
    oval(x, 24, 19, 3, '#fff5dc')
    oval(x - 4, 21, 8, 6, '#fff5dc')
    oval(x, 84, 55, 34, '#699878')
    oval(x, 89, 50, 32, '#507e61')
  }
  box(0, 80, 160, 24, '#94b557')
  box(0, 85, 160, 19, '#b3cb6c')
  oval(80, 98, 74, 8, '#e3bd7d')
  oval(80, 99, 67, 7, '#f1cf90')
  for (const x of [-21, 122]) ctx.drawImage(tree(x + 22), x, 14, 60, 76)
  for (let i = 0; i < 35; i++) {
    const x = (i * 37) % 160,
      y = 81 + ((i * 19) % 10)
    box(x, y, 4, 1, '#809f48')
    box(x + 2, y - 2, 1, 2, '#609344')
    if (i % 3 === 0) box(x + 1, y - 3, 3, 2, i % 2 ? '#fff6bc' : '#ef8c5b')
  }
  oval(80, 96, 20, 3, '#65412763')
  return ctx.canvas
}

export function preview(
  content: HTMLElement,
  a: Identity,
  sprite: (pose: Pose) => HTMLCanvasElement,
  still: boolean,
  braids: Braids | undefined,
  onStyle: (style: Braids) => void,
) {
  const model = modelFor(a)
  content.innerHTML = `<div class="stage">
    <canvas width="320" height="208" aria-label="Character animation"></canvas>
    <div class="turn"><button aria-label="Rotate left">↶</button><strong></strong><button aria-label="Rotate right">↷</button></div>
    <div class="playback"><select aria-label="Animation">${Object.entries(clips)
      .map(([key, [name]]) => '<option value="' + key + '">' + name + '</option>')
      .join('')}</select>
    <button class="toggle"></button><button class="next">Step</button></div>
    ${
      braids
        ? `<label class="hairstyle">Hairstyle <select>
      <option value="forward">Forward braids</option>
      <option value="back">Back braids</option>
    </select></label>`
        : ''
    }
    <small>${model} · ${weapons[model]} · ${braids ? 'Hair and outfit change for this run' : 'Preview only'}</small></div>`
  const canvas = content.querySelector('canvas')!,
    ctx = canvas.getContext('2d')!
  const [left, right] = Array.from(content.querySelectorAll<HTMLButtonElement>('.turn button'))
  const heading = content.querySelector('strong')!
  const choose = content.querySelector<HTMLSelectElement>('.playback select')!
  const style = content.querySelector<HTMLSelectElement>('.hairstyle select')
  if (style && braids) {
    style.value = braids
    style.onchange = () => {
      onStyle(style.value as Braids)
      render()
    }
  }
  const toggle = content.querySelector<HTMLButtonElement>('.toggle')!
  const next = content.querySelector<HTMLButtonElement>('.next')!
  const background = backdrop()
  let frame = 0,
    direction = 0,
    playing = !still,
    timer: number | undefined
  ctx.imageSmoothingEnabled = false
  function render() {
    window.clearTimeout(timer)
    const clip = choose.value as Clip
    const [name, count, ms] = clips[clip]
    heading.textContent = directions[direction]
    toggle.textContent = playing ? 'Pause' : 'Play'
    canvas.setAttribute('aria-label', [a.name, directions[direction], name, frame + 1].join(' · '))
    ctx.drawImage(background, 0, 0, 320, 208)
    const bodyFrame = clip === 'rest' ? Math.floor((frame * 2) / count) : frame
    ctx.drawImage(sprite({ facing: angles[direction], clip, frame: bodyFrame }), 160 - cell.footX, 0)
    if (clip === 'rest') {
      const reclining = isReclining(model)
      const side = reclining && angles[direction] >= 0 ? -1 : 1
      drawSleep(ctx, 160 + side * 42, reclining ? 78 : 107, 2.4, frame, side)
    }
    if (playing)
      timer = window.setTimeout(() => {
        frame = (frame + 1) % count
        render()
      }, ms)
  }
  choose.onchange = () => {
    frame = 0
    render()
  }
  left.onclick = () => {
    direction = (direction + 1) % 8
    render()
  }
  right.onclick = () => {
    direction = (direction + 7) % 8
    render()
  }
  toggle.onclick = () => {
    playing = !playing
    render()
  }
  next.onclick = () => {
    playing = false
    frame = (frame + 1) % clips[choose.value as Clip][1]
    render()
  }
  render()
  return () => window.clearTimeout(timer)
}
