import { defaults } from '../sim/model.ts'

// At the default width we keep the original pixel art dimensions.
export const objectScale = (width: number) => defaults.width / width

// Pick a round distance for a ruler no longer than 100 CSS pixels.
export function mapRuler(pixelsPerUnit: number) {
  const limit = 100 / pixelsPerUnit
  const base = 10 ** Math.floor(Math.log10(limit))
  const units = base * (limit >= 5 * base ? 5 : limit >= 2 * base ? 2 : 1)
  return { units, length: units * pixelsPerUnit }
}
