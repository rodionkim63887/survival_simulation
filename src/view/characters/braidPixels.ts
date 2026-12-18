import { cellOrigin } from './fullBody.ts'
import type { Braids } from './motion.ts'

// The sprite grid is two canvas pixels wide, like the scabbard and
// the seated drawings. Keep the ink, skin, leather and metal colors fixed.
// prettier-ignore
const details = [
  0x28191c,0x412327,0x6a3e30,0x8e5741,0xb67c53,0xda9a56,0xffcb67,0xffebaa,
  0xe7a080,0xf6c29d,0xffe1c9,0xffedda,0xc7957b,0xddb9a2,0xf6d8be,
  0x403624,0x5b5e3b,0x8e914c,0x8d7166,0xbb9480,0xdbc0ae,0xfff9ea,
  0x8b2422,0xd53524,0xff6637,0x136178,0x16a8be,0x92eef1,
].map(rgb => [rgb >> 16,(rgb >> 8)&255,rgb&255])

function nearestColor(r: number, g: number, b: number) {
  let nearest = details[0],
    best = Infinity
  for (const color of details) {
    const distance = (r - color[0]) ** 2 + 2 * (g - color[1]) ** 2 + (b - color[2]) ** 2
    if (distance < best) {
      nearest = color
      best = distance
    }
  }
  return nearest
}

// Each sprite pixel spans a 2×2 square. Resolve hair, cloth and fixed
// details together so that recoloring never splits a pixel at a seam.
// Only Saori's lower row needs this pass on the shared resting sheet.
export function pixelBraids(image: ImageData, mask: Int16Array, kind: 'rest' | 'poses', style: Braids) {
  const { width, height, data } = image
  const offsets = [0, 1, width, width + 1]
  const top = kind === 'rest' ? height / 2 : 0
  for (let y = top; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const start = y * width + x
      let coverage = 0,
        count = 0
      let hair = 0,
        cloth = 0,
        hairTone = 0,
        clothTone = 0
      let r = 0,
        g = 0,
        b = 0
      for (const offset of offsets) {
        const p = start + offset
        const i = p * 4
        coverage += data[i + 3]
        if (data[i + 3] < 128) continue
        if (mask[p] > 0) {
          hair++
          hairTone += mask[p]
        } else if (mask[p] < 0) {
          cloth++
          clothTone += mask[p]
        }
        r += data[i]
        g += data[i + 1]
        b += data[i + 2]
        count++
      }
      if (!coverage) continue
      // Binary edges and nine shade steps keep the silhouettes and
      // highlights readable even in the darkest hair and outfit colors.
      const opaque = coverage >= 2 * 255
      const tone = hair >= 2 ? hairTone / hair : cloth >= 2 ? clothTone / cloth : 0
      const shade = opaque ? Math.round(tone / 28) * 28 : 0
      const color = shade || !opaque ? details[0] : nearestColor(r / count, g / count, b / count)
      for (const offset of offsets) {
        const i = 4 * (start + offset)
        data[i] = color[0]
        data[i + 1] = color[1]
        data[i + 2] = color[2]
        data[i + 3] = opaque ? 255 : 0
        mask[start + offset] = shade
      }
    }
  }
  if (kind === 'poses') fastenings(image, mask, style)
}

// Preserve the small high-contrast stitches and hardware through each
// stride. Positions are in the same unmirrored cells as the costume.
const buckle = ['hggggm', 'gddddm', 'gdbbgm', 'gddddm', 'mggggm']
const clasp = ['...g...', '..dhd..', '.dghmd.', 'ghhhggm', '.dmgmd.', '..dgd..', '...m...']
const lace = ['lcffcs', 'clffsc', 'ccllcc', 'csfflc', 'scffcl']
// Negative values use the outfit dye between the stitches.
const inks: Record<string, number> = {
  d: 0x402324,
  b: 0x905339,
  m: 0xbe7740,
  g: 0xefba64,
  h: 0xffeda4,
  l: 0xf8dfb5,
  s: 0xd9ad83,
  c: -84,
  f: -112,
}
// cell, dress buckle, tunic buckle, star center
// prettier-ignore
const trim = [
  [3,114,118,114,116,120,90], [12,114,118,114,114,120,90], [13,114,116,116,118,120,92],
  [4,128,116,132,116,138,90], [14,126,114,128,116,136,90], [20,124,112,128,116,136,90],
  [6,122,122,128,120,136,96], [7,86,124,106,126,112,102], [8,132,120,140,122,146,94],
  [22,124,120,130,118,134,90], [23,124,120,130,118,134,90],
  [25,124,120,130,118,136,90], [26,130,118,130,120,136,92],
]
function fastenings({ width, data }: ImageData, mask: Int16Array, style: Braids) {
  for (const [cell, x, y, u, v, sx, sy] of trim) {
    const origin = cellOrigin(cell)
    function stitch(left: number, top: number, rows: string[]) {
      for (const [row, line] of rows.entries()) {
        for (let col = 0; col < line.length; col++) {
          const color = inks[line[col]]
          if (!color) continue
          const start = (origin.y + top + row * 2) * width + origin.x + left + col * 2
          for (const p of [start, start + 1, start + width, start + width + 1]) {
            mask[p] = Math.min(0, color)
            if (color > 0) data.set([color >> 16, (color >> 8) & 255, color & 255, 255], p * 4)
          }
        }
      }
    }
    if (style === 'back') {
      stitch(u, v, buckle)
      stitch(sx - 6, sy - 6, clasp)
    } else {
      stitch(x, y, buckle)
      stitch(x, y - 12, lace)
      if ([3, 12, 13, 4, 14, 20].includes(cell)) stitch(x, y - 22, lace)
    }
  }
}
