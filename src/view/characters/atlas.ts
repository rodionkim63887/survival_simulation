import { dyeMask, tint, type Palette, type Sheet } from './palette.ts'
import { pixelBraids } from './braidPixels.ts'
import { braidPoses, backBraids, type BraidArt } from './braids.ts'
import { surface } from '../art.ts'
import type { Braids, Model, Pose } from './motion.ts'
import { frameWidth, frameHeight, cellOrigin, poseCells } from './fullBody.ts'
export type Featured = Exclude<Model, 'Traveler'>
type Art = Record<'face' | 'rest', (colors: Palette) => CanvasImageSource> & {
  poses: (colors: Palette, pose: Pose) => CanvasImageSource
}
const artwork: Partial<Record<Featured, Art>> = {}
let wayfarer: Art | undefined

export function artFor(model: Model, braids?: Braids) {
  if (model === 'Traveler') return
  if (model === 'Saori' && braids === 'back') return wayfarer
  return artwork[model]
}

async function texture(url: URL) {
  const image = new Image()
  image.src = url.href
  await image.decode()
  return image
}

// Render resting art on a coarser grid to match the standing sprites.
// Keep the full source sheet intact for future adjustments.
export const restCell = 64
export function restSheet(image: HTMLCanvasElement) {
  const c = surface(image.width / 2, image.height / 2)
  c.filter = 'contrast(110%)'
  c.drawImage(image, 0, 0, c.canvas.width, c.canvas.height)
  return c.canvas
}

// Cache only colors actually used. Old palettes and their canvas textures
// can be collected when the map restarts with another seed.
export function variants(model: Featured, kind: Sheet, source: HTMLImageElement, braids?: BraidArt) {
  const style = braids && (braids.outfit ? 'back' : 'forward')
  // Align the full Wayfarer portrait with Saori's eye and mouth landmarks.
  const portrait = style === 'back' && kind === 'face'
  const c = portrait ? surface(512, 600) : surface(source.width, source.height)
  const { width, height } = c.canvas
  if (portrait) c.drawImage(source, 2, 8, width, height)
  else c.drawImage(source, 0, 0)
  if (braids && kind !== 'face') braidPoses(c, kind, braids)
  const image = c.getImageData(0, 0, width, height)
  if (portrait) {
    // Let the portrait backdrop show through the two loops at the temples.
    for (const left of [68, 422])
      for (let y = 216; y < 268; y++)
        for (let x = left; x < left + 21; x++) {
          const i = (y * width + x) * 4
          if (image.data[i + 2] > 170) image.data[i + 3] = 0
        }
  }
  const mask = dyeMask(model, kind, image.data, width, style)
  if (style && kind !== 'face') {
    if (braids?.outfit) backBraids(c, kind, image, mask, braids.outfit)
    pixelBraids(image, mask, kind, style)
  }
  const cache = new WeakMap<Palette, HTMLCanvasElement>()
  return (colors: Palette, pose?: Pose) => {
    // A full 27-pose sheet costs over 5 MiB per palette. Only prepare
    // the requested cells on the shared canvas. MapView immediately copies
    // it into its bounded sprite cache before rendering the next villager.
    if (kind === 'poses' && pose) {
      for (const index of poseCells(model, pose)) {
        const { x, y } = cellOrigin(index)
        for (let row = y; row < y + frameHeight; row++) {
          const start = row * width + x
          tint(image.data, mask, colors, start, start + frameWidth)
        }
        c.putImageData(image, 0, 0, x, y, frameWidth, frameHeight)
      }
      return c.canvas
    }
    const existing = cache.get(colors)
    if (existing) return existing
    tint(image.data, mask, colors)
    const result = surface(width, height)
    result.putImageData(image, 0, 0)
    const canvas = kind === 'rest' ? restSheet(result.canvas) : result.canvas
    cache.set(colors, canvas)
    return canvas
  }
}

export async function loadCast() {
  const [
    yumi,
    saori,
    plum,
    blonde,
    seated,
    tatsuya,
    portrait,
    reclining,
    ryota,
    ryotaFace,
    ryotaRest,
    daisuke,
    daisukeFace,
    daisukeRest,
    maki,
    makiFace,
    makiRest,
    kazuki,
    kazukiFace,
    kazukiRest,
    akane,
    akaneFace,
    akaneRest,
    front,
    back,
    wayfarerFace,
    forwardFront,
    forwardSide,
    forwardRear,
  ] = await Promise.all([
    texture(new URL('./assets/yumi.png', import.meta.url)),
    texture(new URL('./assets/saori.png', import.meta.url)),
    texture(new URL('./assets/yumi-face.png', import.meta.url)),
    texture(new URL('./assets/saori-face.png', import.meta.url)),
    texture(new URL('./assets/rest.png', import.meta.url)),
    texture(new URL('./assets/tatsuya.png', import.meta.url)),
    texture(new URL('./assets/tatsuya-face.png', import.meta.url)),
    texture(new URL('./assets/tatsuya-rest.png', import.meta.url)),
    texture(new URL('./assets/ryota.png', import.meta.url)),
    texture(new URL('./assets/ryota-face.png', import.meta.url)),
    texture(new URL('./assets/ryota-rest.png', import.meta.url)),
    texture(new URL('./assets/daisuke.png', import.meta.url)),
    texture(new URL('./assets/daisuke-face.png', import.meta.url)),
    texture(new URL('./assets/daisuke-rest.png', import.meta.url)),
    texture(new URL('./assets/maki.png', import.meta.url)),
    texture(new URL('./assets/maki-face.png', import.meta.url)),
    texture(new URL('./assets/maki-rest.png', import.meta.url)),
    texture(new URL('./assets/kazuki.png', import.meta.url)),
    texture(new URL('./assets/kazuki-face.png', import.meta.url)),
    texture(new URL('./assets/kazuki-rest.png', import.meta.url)),
    texture(new URL('./assets/akane.png', import.meta.url)),
    texture(new URL('./assets/akane-face.png', import.meta.url)),
    texture(new URL('./assets/akane-rest.png', import.meta.url)),
    texture(new URL('./assets/wayfarer.png', import.meta.url)),
    texture(new URL('./assets/wayfarer-back.png', import.meta.url)),
    texture(new URL('./assets/saori-back-face.png', import.meta.url)),
    texture(new URL('./assets/saori-forward-front.png', import.meta.url)),
    texture(new URL('./assets/saori-forward-side.png', import.meta.url)),
    texture(new URL('./assets/saori-forward-rear.png', import.meta.url)),
  ])
  function sheets(
    model: Featured,
    poses: HTMLImageElement,
    face: HTMLImageElement,
    rest: HTMLImageElement,
    braids?: BraidArt,
  ): Art {
    return {
      poses: variants(model, 'poses', poses, braids),
      face: variants(model, 'face', face, braids),
      rest: variants(model, 'rest', rest, braids),
    }
  }
  artwork.Yumi = sheets('Yumi', yumi, plum, seated)
  const braids = { front: forwardFront, side: forwardSide, rear: forwardRear }
  artwork.Saori = sheets('Saori', saori, blonde, seated, braids)
  wayfarer = sheets('Saori', saori, wayfarerFace, seated, { ...braids, outfit: { front, back } })
  artwork.Tatsuya = sheets('Tatsuya', tatsuya, portrait, reclining)
  artwork.Ryota = sheets('Ryota', ryota, ryotaFace, ryotaRest)
  artwork.Daisuke = sheets('Daisuke', daisuke, daisukeFace, daisukeRest)
  artwork.Maki = sheets('Maki', maki, makiFace, makiRest)
  artwork.Kazuki = sheets('Kazuki', kazuki, kazukiFace, kazukiRest)
  artwork.Akane = sheets('Akane', akane, akaneFace, akaneRest)
}
