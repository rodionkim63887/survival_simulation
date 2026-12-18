import type { Model } from './motion.ts'
export type Featured = Exclude<Model, 'Traveler'>
type Art = { poses: HTMLImageElement; face: HTMLImageElement; rest: HTMLImageElement }
export const artwork: Partial<Record<Featured, Art>> = {}

async function texture(url: URL) {
  const image = new Image()
  image.src = url.href
  await image.decode()
  return image
}

export async function loadCast() {
  const [yumi, saori, plum, blonde, rest] = await Promise.all([
    texture(new URL('./assets/yumi.png', import.meta.url)),
    texture(new URL('./assets/saori.png', import.meta.url)),
    texture(new URL('./assets/yumi-face.png', import.meta.url)),
    texture(new URL('./assets/saori-face.png', import.meta.url)),
    texture(new URL('./assets/rest.png', import.meta.url)),
  ])
  artwork.Yumi = { poses: yumi, face: plum, rest }
  artwork.Saori = { poses: saori, face: blonde, rest }
}
