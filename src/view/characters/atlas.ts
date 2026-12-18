import { surface } from '../art.ts'
import type { Model } from './motion.ts'
export type Featured = Exclude<Model, 'Traveler'>
type Art = { poses: HTMLImageElement; face: HTMLImageElement; rest: HTMLCanvasElement }
export const artwork: Partial<Record<Featured, Art>> = {}

async function texture(url: URL) {
  const image = new Image()
  image.src = url.href
  await image.decode()
  return image
}

// Render the seated art on a coarser grid to match the standing sprites.
// Keep the full source sheet intact for future adjustments.
export const restCell = 64
export function restSheet(image: CanvasImageSource) {
  const c = surface(3 * restCell, 2 * restCell)
  c.filter = 'contrast(110%)'
  c.drawImage(image, 0, 0, c.canvas.width, c.canvas.height)
  return c.canvas
}

export async function loadCast() {
  const [yumi, saori, plum, blonde, seated] = await Promise.all([
    texture(new URL('./assets/yumi.png', import.meta.url)),
    texture(new URL('./assets/saori.png', import.meta.url)),
    texture(new URL('./assets/yumi-face.png', import.meta.url)),
    texture(new URL('./assets/saori-face.png', import.meta.url)),
    texture(new URL('./assets/rest.png', import.meta.url)),
  ])
  const rest = restSheet(seated)
  artwork.Yumi = { poses: yumi, face: plum, rest }
  artwork.Saori = { poses: saori, face: blonde, rest }
}
