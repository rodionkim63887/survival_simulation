import { dyeMask, tint, type Palette, type Sheet } from './palette.ts'
import { surface } from '../art.ts'
import type { Model } from './motion.ts'
export type Featured = Exclude<Model, 'Traveler'>
type Art = Record<Sheet, (colors: Palette) => CanvasImageSource>
export const artwork: Partial<Record<Featured, Art>> = {}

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
export function variants(model: Featured, kind: Sheet, source: HTMLImageElement) {
  const { width, height } = source
  const c = surface(width, height)
  c.drawImage(source, 0, 0)
  const image = c.getImageData(0, 0, width, height)
  const mask = dyeMask(model, kind, image.data, width)
  const cache = new WeakMap<Palette, HTMLCanvasElement>()
  return (colors: Palette) => {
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
  const [yumi, saori, plum, blonde, seated, tatsuya, portrait, reclining] = await Promise.all([
    texture(new URL('./assets/yumi.png', import.meta.url)),
    texture(new URL('./assets/saori.png', import.meta.url)),
    texture(new URL('./assets/yumi-face.png', import.meta.url)),
    texture(new URL('./assets/saori-face.png', import.meta.url)),
    texture(new URL('./assets/rest.png', import.meta.url)),
    texture(new URL('./assets/tatsuya.png', import.meta.url)),
    texture(new URL('./assets/tatsuya-face.png', import.meta.url)),
    texture(new URL('./assets/tatsuya-rest.png', import.meta.url)),
  ])
  function register(
    model: Featured,
    poses: HTMLImageElement,
    face: HTMLImageElement,
    rest: HTMLImageElement,
  ) {
    artwork[model] = {
      poses: variants(model, 'poses', poses),
      face: variants(model, 'face', face),
      rest: variants(model, 'rest', rest),
    }
  }
  register('Yumi', yumi, plum, seated)
  register('Saori', saori, blonde, seated)
  register('Tatsuya', tatsuya, portrait, reclining)
}
