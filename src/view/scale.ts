import { defaults } from '../sim/model.ts'

// At the default width we keep the original pixel art dimensions.
export const objectScale = (width: number) => defaults.width / width

// The map fills its viewport independently on each axis. This ruler is horizontal.
export function mapRuler(width: number, pixels: number, zoom: number) {
  const pixelsPerUnit = (pixels * zoom) / width
  const limit = 100 / pixelsPerUnit
  const base = 10 ** Math.floor(Math.log10(limit))
  const units = base * (limit >= 5 * base ? 5 : limit >= 2 * base ? 2 : 1)
  return { units, length: units * pixelsPerUnit }
}
