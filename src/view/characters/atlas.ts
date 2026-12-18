import type { Model } from './motion.ts'
export type Featured = Exclude<Model, 'Traveler'>
export const artwork: Partial<Record<Featured, { poses: HTMLImageElement; face: HTMLImageElement }>> = {}

async function texture(url: URL) {
  const image = new Image()
  image.src = url.href
  await image.decode()
  return image
}

export async function loadCast() {
  const [yumi, saori, plum, blonde] = await Promise.all([
    texture(new URL('./assets/yumi.png', import.meta.url)),
    texture(new URL('./assets/saori.png', import.meta.url)),
    texture(new URL('./assets/yumi-face.png', import.meta.url)),
    texture(new URL('./assets/saori-face.png', import.meta.url)),
  ])
  artwork.Yumi = { poses: yumi, face: plum }
  artwork.Saori = { poses: saori, face: blonde }
}
