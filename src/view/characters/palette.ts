import { random, type Identity } from '../../sim/model.ts'
import { frameWidth, frameHeight, columns } from './fullBody.ts'
import { modelFor } from './motion.ts'
import type { Featured } from './atlas.ts'

// Shadow, midtone and highlight. The darkest ink is shared across all ramps.
const hair = [
  [0x995432, 0xf1b965, 0xffebaf], // golden blonde
  [0x502733, 0x995036, 0xe19563], // chestnut
  [0x242033, 0x393648, 0x757490], // raven
  [0x645770, 0xbab6ca, 0xfff6ee], // silver
  [0x692634, 0xc15136, 0xffaa65], // auburn
  [0x43233e, 0x79486b, 0xc888ac], // plum
  [0x48323a, 0x796157, 0xc5a88e], // ash brown
  [0x753f30, 0xc18243, 0xffda85], // honey
]
const cloth = [
  [0x393426, 0x83824f, 0xd5cc85], // olive
  [0x491e30, 0x993d52, 0xe78c88], // burgundy
  [0x23243d, 0x405484, 0x87a2cf], // navy
  [0x643744, 0xc77784, 0xfeb7aa], // dusty rose
  [0x20332f, 0x407556, 0x87b57c], // forest
  [0x422f54, 0x8765a2, 0xd3abd8], // lavender
  [0x193444, 0x348484, 0x8ad2be], // teal
  [0x5b3425, 0xc18732, 0xffdb72], // ochre
]

export type Palette = { hair: number; dress: number }

// Shuffle independently of behavior. Use the original roster so a death
// never changes another villager's appearance.
export function castColors(seed: number, roster: Identity[]) {
  const draw = { Female: random(seed ^ 0x57a3e9f1), Male: random(seed ^ 0x74a750c9) }
  const colors = new Map<number, Palette>()
  const pool: Partial<Record<Featured, Palette[]>> = {}
  for (const a of roster) {
    const model = modelFor(a)
    if (model === 'Traveler') continue
    const bag = (pool[model] ??= [])
    if (!bag.length) {
      for (let h = 0; h < hair.length; h++)
        for (let d = 0; d < cloth.length; d++) bag.push({ hair: h, dress: d })
    }
    const index = Math.floor(draw[a.sex]() * bag.length)
    colors.set(a.id, bag.splice(index, 1)[0])
  }
  return colors
}

export type Sheet = 'poses' | 'face' | 'rest'

// Saori's hair overlaps skin tones. Trace the hairline, ears and braids
// in source-cell coordinates. Everything outside these boundaries keeps
// its original shading unless it matches the olive fabric below.
// prettier-ignore
const braids = [
  // Front, profile, back, idle, stride, sword.
  [0,0,160,0,160,69,106,69,101,98,92,98,90,75,100,66,100,51,90,40,88,30,75,30,70,41,62,52,65,66,74,74,71,99,65,99,61,90,58,71,0,71],
  [0,0,160,0,160,106,94,106,92,82,83,78,79,85,73,102,68,101,69,82,70,73,74,51,63,44,55,33,55,48,49,60,0,60],
  [0,0,160,0,160,76,106,76,103,96,102,116,88,116,89,79,86,73,75,73,72,79,72,116,58,116,58,82,0,82],
  [0,0,160,0,160,72,106,72,102,100,94,100,91,73,102,66,103,50,94,44,92,33,82,33,73,47,67,53,71,67,76,74,75,99,68,99,60,71,0,71],
  [0,0,160,0,160,85,106,85,108,68,109,44,100,33,88,48,82,52,85,65,87,77,88,95,82,94,79,80,72,77,64,88,53,108,40,108,0,98],
  [0,0,160,0,160,80,109,80,108,64,106,45,96,34,87,47,78,52,80,64,82,77,83,95,78,95,75,80,68,78,62,92,51,106,38,106,0,98],
]
// prettier-ignore
const seatedBraids = [
  [0,0,128,0,128,110,98,104,91,96,89,83,85,69,79,66,85,57,83,53,75,49,72,37,60,37,56,49,47,54,51,66,44,71,36,88,33,104,0,104],
  [0,0,128,0,128,68,87,68,92,60,92,40,82,37,76,50,60,56,62,66,50,65,41,78,35,95,33,103,0,103],
  [0,0,128,0,128,64,68,64,56,72,45,85,33,90,33,104,0,104],
]
// prettier-ignore
const portraitHair = [
  0,0,512,0,512,450,404,476,388,511,388,600,327,600,327,503,317,482,329,458,318,442,319,383,351,369,354,282,
  336,246,306,201,289,249,271,249,290,213,290,150,225,146,223,213,244,249,223,249,
  199,201,158,254,162,325,168,330,168,366,198,382,198,457,188,468,199,481,190,509,190,600,127,600,127,538,109,505,107,469,0,467
]
// Count polygon crossings along a horizontal ray through the pixel.
function inside(x: number, y: number, points: number[]) {
  let hit = false
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const ax = points[i],
      ay = points[i + 1],
      bx = points[j],
      by = points[j + 1]
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) hit = !hit
  }
  return hit
}

function saoriHair(sheet: Sheet, cell: number, x: number, y: number) {
  if (sheet === 'face') {
    if (y > 475 && (x < 113 || x > 397)) return false
    if (y > 276 && y < 336 && ((x > 116 && x < 139) || (x > 377 && x < 400))) return false
    return inside(x, y, portraitHair)
  }
  if (sheet === 'rest') return inside(x, y, seatedBraids[cell])
  if (y > 116) return false
  if (cell === 1 && x >= 84 && x <= 92 && y >= 51 && y <= 63) return false
  if (
    y > 52 &&
    y < 65 &&
    ((cell === 0 && ((x >= 57 && x < 62) || (x >= 104 && x < 109))) ||
      (cell === 3 && ((x > 55 && x < 63) || (x > 104 && x < 111))) ||
      (cell === 4 && x >= 68 && x <= 74) ||
      (cell === 5 && x >= 64 && x <= 70))
  )
    return false
  return inside(x, y, braids[cell])
}

// The last row of the head in each whole drawing, including the beard.
// Crouching and lunging move the hairline relative to the feet.
// prettier-ignore
const jaw = [
  85,84,85, 84,84,81, 87,97,92,
  81,81,82, 83,83,86, 84,92,86,
  85,85,86, 113,83,83, 113,83,83,
]
// prettier-ignore
const eyes = [
  [128,144,56], [127,144,55], [128,145,56], [103,137,56], [119,144,56], null, [127,143,57], [116,129,72], [136,150,60],
  null, null, null, [104,136,56], [103,136,56], [123,147,57], null, null, null,
  [129,144,56], [128,144,58], [120,146,58], [142,164,90], [124,137,55], [122,136,56], [143,164,91], [126,139,55], [124,139,55],
]
// prettier-ignore
const tatsuyaLocks = [0,0,512,0,512,311,392,311,389,256,373,251,356,263,347,194,323,154,280,150,242,150,208,152,210,193,223,212,207,208,189,176,181,182,184,212,162,186,149,216,144,262,128,250,116,259,114,304,0,304]
// prettier-ignore
const whiskers = [145,299,164,337,190,374,231,409,242,406,245,390,258,390,263,406,280,408,320,369,349,313,354,289,355,361,280,436,226,436,144,360]
// prettier-ignore
const recliningHair = [0,0,75,0,75,35,70,36,70,53,66,62,39,66,30,57,27,50,12,51,0,42]

function tatsuyaMaterial(sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  if (sheet === 'face') {
    if (y >= 450 && g - b >= 6 && r < 148 && g >= r - 1) return -1
    if (r - g < 5 || g - b < 3) return 0
    const moustache = x >= 194 && x <= 312 && y >= 341 && y < 359 && r < 196
    return moustache || inside(x, y, tatsuyaLocks) || inside(x, y, whiskers) ? 1 : 0
  }
  const hair = r < 230 && r - g > 9 && g - b > 5 && b < 132
  const fabric = r < 150 && g - b >= 7 && g - b > (r - g) * 1.1
  if (sheet === 'rest') {
    if (fabric && y > 48 && x < 106) return -1
    return hair && inside(x, y, recliningHair) ? 1 : 0
  }
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  const row = y % frameHeight
  const local = x % frameWidth
  const crouching = index === 21 || index === 24
  // Keep the fruit, bottle and metal fittings out of the dye regions.
  if ((index === 23 || index === 26) && row > 69 && local >= 132) return 0
  if (index === 22 && row >= 93 && local >= 134) return 0
  if (fabric && row > 70 && row < 158) return -1
  if (row > jaw[index] || !hair || (!crouching && local > 168)) return 0
  const eye = eyes[index]
  if (eye && local >= eye[0] && local <= eye[1] && row >= eye[2] - 2 && row <= eye[2] + 10) return 0
  return 1
}

// The brown locks share their hue with the leather strap and wooden club.
// Bound the hair to the head, accounting for the lowered gathering poses.
// prettier-ignore
const ryotaLocks = [
  0,0,512,0,512,360,406,360,400,283,374,304,363,370,339,425,326,421,334,351,347,328,
  354,281,343,256,332,183,310,175,285,176,271,259,264,208,255,262,241,291,225,273,
  221,205,197,224,180,238,165,255,162,298,176,350,193,391,189,431,160,403,151,370,
  147,340,141,292,116,288,113,366,0,366,
]
// Hairline, near ear and nape in cell coordinates. The front-facing
// drawings have bangs on both sides, with a gap for the eyes.
// prettier-ignore
const ryotaHair = [
  [58,106,78], [56,106,76], [58,109,80], [54,98,71], [56,98,76], [60,132,80],
  [58,106,79], [69,101,89], [57,120,82], [66,142,82], [62,141,81], [60,145,83],
  [53,96,71], [53,98,71], [57,103,79], [63,135,84], [67,132,87], [64,150,85],
  [54,105,79], [57,108,81], [57,108,80], [83,121,101], [56,103,81], [56,101,80],
  [83,120,102], [55,100,79], [54,106,78],
]
function ryotaMaterial(sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  const tunic = b > g + 4 && b > r + 7 && g - r < 26
  if (sheet === 'face') {
    if (y > 470 && tunic) return -1
    if (r > 225 || r < g + 10 || y > 431) return 0
    return inside(x, y, ryotaLocks) ? 1 : 0
  }
  const hair = r - g > 9 && g - b > 4 && r < 215 && b < 124
  if (sheet === 'rest') {
    if (tunic && y > 55) return -1
    return hair && y < 62 && (x < 69 || x > 92 || y < 40) ? 1 : 0
  }
  const row = y % frameHeight
  const local = x % frameWidth
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  if (tunic && row > 69 && row < 158 && !(index >= 25 && local > 133)) return -1
  if (!hair) return 0
  const [brow, ear, nape] = ryotaHair[index]
  if (row > nape) return 0
  if ((index === 6 && local >= 157) || (index === 15 && local >= 175 - (row - 45) * 0.6)) return 0
  if (row < brow || local < ear) return 1
  if (index === 3 || index === 12 || index === 13) return local > 149 ? 1 : 0
  return 0
}

// Eye highlights are as light as the silver bangs. Each occupied entry
// gives the eye line and horizontal centers in the corresponding cell.
// prettier-ignore
const daisukeEyes = [
  [61,140], [61,140], [61,140], [62,110,134], [61,126,142], null, [69,130,151], [79,110], [68,138],
  null, null, null, [62,110,133], [62,110,133], [70,131,149], null, null, null,
  [61,140], [61,143], [61,126,142], [96,148], [64,130,144], [63,132], [96,145], [63,136], null,
]

// Daisuke's silver hair and navy cape are distinct from the warm skin,
// leather and wood. Limit their regions to keep the steel spearhead,
// diamond clasp, eyes and blue bottle out of the color ramps.
function daisukeMaterial(sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  const cloth = b > r + 5 && b > g + 4 && g - r < 24
  if (sheet === 'face') {
    if (y >= 430) return cloth ? -1 : 0
    if (y > 253 && x > 159 && x < 348 && !(x > 216 && x < 253 && y < 277)) return 0
    return y < 163 || (b >= r - 12 && b >= g - 8 && r > 52) ? 1 : 0
  }
  const hair = r > 60 && r - g < 33 && g - b < 21 && r >= b && b <= g + 3
  if (sheet === 'rest') {
    if (cloth && y > 55) return -1
    return hair && y < 68 ? 1 : 0
  }
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  const row = y % frameHeight,
    local = x % frameWidth
  const crouch = index === 21 || index === 24
  if (((index === 25 && row > 75) || (index === 26 && row > 51)) && local > 144) return 0
  if (cloth && row > (crouch ? 90 : 66) && row < 150) return -1
  const hairline = crouch ? 111 : index === 7 || index === 16 ? 90 : 78
  if (!hair || row > hairline) return 0
  const eyes = daisukeEyes[index]
  if (
    eyes &&
    Math.abs(row - eyes[0]) <= 7 &&
    (Math.abs(local - eyes[1]) <= 7 || (eyes.length === 3 && Math.abs(local - eyes[2]) <= 6))
  )
    return 0
  if (index === 16 && row > 73 && local > 145) return 0 // rolled cuff in the rear thrust
  if ((index === 6 || index === 7 || index === 15 || index === 16) && local > 167) return 0
  return 1
}

// The skirt and buns are almost the same red. Separate them at the cape,
// following its diagonal edge when Maki is curled up.
// prettier-ignore
const makiBangs = [
  0,0,512,0,512,455,390,455,390,341,399,325,399,283,381,288,380,455,352,455,
  352,345,335,339,357,302,357,252,318,251,289,183,289,253,253,263,224,215,
  220,163,182,230,157,248,160,299,176,339,152,346,152,455,134,455,134,288,
  113,283,113,343,123,346,123,455,0,455,
]
function makiMaterial(sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  const red = r - g
  if (red < 21 || b > 153) return 0
  if (sheet === 'face') {
    if (y < 455) return inside(x, y, makiBangs) ? 1 : 0
    if (Math.abs(x - 257) < (y < 503 ? 54 : 26) && y < 559) return 0
    return red > 32 && g - b > 12 ? -1 : 0
  }
  if (sheet === 'rest') {
    if (x < 99 && x + y < 139) return 1
    return x < 148 && red > 32 ? -1 : 0
  }
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  const row = y % frameHeight,
    local = x % frameWidth
  const crouch = index === 21 || index === 24
  // The fruit sits beside her mouth only while eating. Keep the skirt
  // beneath it in the same dye region as in the empty-handed poses.
  if (
    (index === 21 && local >= 167 && row > 150) ||
    (index === 22 && row > 84 && row < 122 && local > 139) ||
    (index === 23 && row > 72 && row < 114 && local > 134)
  )
    return 0
  const level = crouch ? row - 33 : row
  if (level > 76 && level < 123 && red > 72 && g - b > red * 0.54 && g < 156 && b < 87) return -1
  if (level < 95 && g < 169 && g - b < red * 0.52 && (level < 55 || (red > 50 && b < 99))) return 1
  // The tops of the boots and the bent knee are warm brown. Only the
  // deeper reds below the belt belong to the skirt.
  if (row > (crouch ? 138 : 115) && row < 168 && red > 58 && g - b < red * 0.47 && red > r * 0.466)
    return -1
  return 0
}

// Kazuki's portrait uses violet-black hair, whereas the small sprites use
// dark brown. Keep the blue irises, lens rims, book and staff undyed.
// The ears and round spectacles overlap the brown hair tones. Each cell
// gives the left edge of the ear, the brow line and the base of the head.
// Coordinates on the two kneeling drawings are relative to the lowered head.
// prettier-ignore
const kazukiHead = [
  [109,54,81], [110,54,81], [109,54,81], [90,53,82], [100,53,83], [130,54,83],
  [106,60,89], [78,69,92], [109,59,88], [180,0,80], [180,0,79], [136,55,80],
  [90,53,82], [90,53,82], [109,59,88], [139,65,85], [143,65,86], [141,65,86],
  [113,54,81], [119,59,87], [100,53,83], [119,57,81], [104,54,83], [103,54,83],
  [117,57,81], [105,54,83], [107,54,83],
]
function kazukiMaterial(sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  const gold = g - b > 24 && g - b > (r - g) * 0.76 && r - g > 21 && b < 144
  if (sheet === 'face') {
    if (y >= 430) {
      if (y > 557 && x > 182 && x < 324) return 0
      return gold ? -1 : 0
    }
    return b > g && r > g && r < 192 ? 1 : 0
  }
  const locks = r < 177 && r > g && g - b <= (r - g) * 0.73
  if (sheet === 'rest') {
    if (y > 47 && y < 91 && gold && b < 110) return -1
    if (x > 45 && x < 91 && y > 63 - x * 0.28) return 0
    return y < 61 && locks ? 1 : 0
  }
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  const local = x % frameWidth
  const crouch = index === 21 || index === 24
  const row = (y % frameHeight) - (crouch ? 34 : 0)
  const [ear, brow, nape] = kazukiHead[index]
  if (row >= brow && local >= ear + Math.max(0, 10 - (row - brow)) * 1.6 && row < nape + 3) return 0
  // Skip the staff on the raised guard and the items held near his face.
  if (index === 6 && local + row > 244) return 0
  if ((index === 15 || index === 16) && local > 162) return 0
  if (index >= 22 && index !== 24 && row > 54 && local > 144) return 0
  if (index === 23 && local > 132 && row > 72) return 0
  if (row > (crouch ? 68 : 76) && row < 123 && gold && b < 108 && g - b > 32) return -1
  return row < nape && locks ? 1 : 0
}

// Akane's high ponytail reaches below the scarf. Select the cool locks by
// hue and limit the red dye to the scarf, away from fruit, skin and leather.
function akaneMaterial(sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  if (sheet === 'face') {
    if (g > r + 5 && b > r + 5) return 1
    return y > 444 && r > g + 23 && b > g - 5 ? -1 : 0
  }
  const row = y % frameHeight
  const local = x % frameWidth
  const cool = g >= r - 2 && b >= r - 19 && Math.abs(g - b) < 26 && r < 155
  const red = r - g > 29 && g - b < (r - g) * 0.27
  if (sheet === 'rest') {
    if (x < 105 && cool) return 1
    return x < 109 && y > 49 && red ? -1 : 0
  }
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  const crouching = index === 21 || index === 24
  if (index === 23 && local >= 130 && row > 74) return 0
  if (index >= 21 && local > 142 && row > (crouching ? 145 : 82)) return 0
  // The dagger tips rise alongside the ponytail during the two guards.
  if (index === 6 && local > 158 && row + local > 256) return 0
  if (index === 15 && ((local < 84 && row - local > 20) || (local > 157 && row > 75))) return 0
  if (index === 16 && local > 162) return 0
  if (cool && row < (crouching ? 136 : index === 6 && local < 100 ? 124 : 112)) return 1
  return red && row > 78 && row < 151 ? -1 : 0
}

// Position separates similarly colored materials. Within each region the
// source hue excludes lace, leather, eyes, skin and the weapon.
function material(model: Featured, sheet: Sheet, x: number, y: number, r: number, g: number, b: number) {
  if (model === 'Akane') return akaneMaterial(sheet, x, y, r, g, b)
  if (model === 'Kazuki') return kazukiMaterial(sheet, x, y, r, g, b)
  if (model === 'Maki') return makiMaterial(sheet, x, y, r, g, b)
  if (model === 'Daisuke') return daisukeMaterial(sheet, x, y, r, g, b)
  if (model === 'Ryota') return ryotaMaterial(sheet, x, y, r, g, b)
  if (model === 'Tatsuya') return tatsuyaMaterial(sheet, x, y, r, g, b)
  const face = sheet === 'face',
    rest = sheet === 'rest'
  const cell = face ? 0 : Math.floor(x / (rest ? 128 : 160))
  if (rest) {
    const row = y < 128 ? 'Yumi' : 'Saori'
    if (model !== row) return 0
    y %= 128
  }
  const local = x % 160
  if (sheet === 'poses' && cell === 5 && y >= 110 && local > Math.max(99, y - 19)) return 0
  if (model === 'Yumi') {
    if (b <= g + 3 || r <= g + 5) return 0
    if (face) {
      if (y >= 485) return -1
      if (y > 260 && y < 340 && x > 133 && x < 328) return 0
      return 1
    }
    if (rest) return y < (cell === 2 ? 68 : 73) ? 1 : -1
    if (y < 81) {
      if (y >= 47 && y <= 64 && cell !== 2) {
        const [left, right] = [
          [69, 90],
          [62, 62],
          [0, 0],
          [72, 94],
          [85, 103],
          [82, 99],
        ][cell]
        if (Math.abs(local - left) <= 5 || Math.abs(local - right) <= 5) return 0
      }
      return 1
    }
    return y < 159 && !(y >= 106 && y <= 112) ? -1 : 0
  }
  const px = face ? x : rest ? x % 128 : local
  if (
    y >= (face ? 510 : rest ? 66 : 78) &&
    g - b > 7 &&
    r - g < Math.max(11, g * 0.17) &&
    g - b > (r - g) * 1.4 &&
    r < 185 &&
    b < 144
  ) {
    if (!rest && !face && (y > 156 || (y > 104 && y < 114))) return 0
    return -1
  }
  if (g - b < 5 || r - g < 4 || g < 24 || b > 223) return 0
  if (!face && !rest && y >= 82 && b > 150 && g - b < 39) return 0
  return saoriHair(sheet, cell, px, y) ? 1 : 0
}

function gradient(colors: number[]) {
  const stops = [0x241820, ...colors]
  const table = new Uint8ClampedArray(256 * 3)
  for (let i = 0; i < 256; i++) {
    const t = i / 85,
      j = Math.min(2, Math.floor(t))
    for (let channel = 0; channel < 3; channel++) {
      const shift = 16 - channel * 8
      const a = (stops[j] >> shift) & 255,
        b = (stops[j + 1] >> shift) & 255
      table[3 * i + channel] = a + (b - a) * (t - j)
    }
  }
  return table
}
const hairTones = hair.map(gradient),
  dressTones = cloth.map(gradient)

// Build a mask once per source sheet. Sign selects the material and
// magnitude stores its original shading, normalized for each source dye.
export function dyeMask(model: Featured, sheet: Sheet, pixels: Uint8ClampedArray, width: number) {
  const mask = new Int16Array(pixels.length / 4)
  const portrait = sheet === 'face'
  const [hairMid, dressMid] = {
    Yumi: portrait ? [78, 86] : [96, 105],
    Saori: [196, portrait ? 112 : 135],
    Maki: [portrait ? 125 : 117, portrait ? 145 : 125],
    Kazuki: [portrait ? 77 : 82, 151],
    Akane: [portrait ? 91 : 74, portrait ? 81 : 95],
    Daisuke: [190, portrait ? 72 : 82],
    Ryota: [portrait ? 117 : 136, portrait ? 97 : 91],
    Tatsuya: [portrait ? 165 : 156, portrait ? 79 : sheet === 'rest' ? 96 : 105],
  }[model]
  for (let p = 0; p < mask.length; p++) {
    const i = 4 * p
    if (pixels[i + 3] < 12) continue
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2]
    const kind = material(model, sheet, p % width, Math.floor(p / width), r, g, b)
    if (!kind) continue
    const value = (r + 2 * g + b) / 4
    if (value < 34) continue
    const mid = kind === 1 ? hairMid : dressMid
    const range = kind === 1 && model === 'Saori' ? 43 : 70
    const tone = value <= mid ? (170 * (value - 30)) / (mid - 30) : 170 + (85 * (value - mid)) / range
    mask[p] = kind * Math.min(255, Math.round(tone))
  }
  return mask
}

export function tint(
  pixels: Uint8ClampedArray,
  mask: Int16Array,
  colors: Palette,
  start = 0,
  end = mask.length,
) {
  const h = hairTones[colors.hair],
    d = dressTones[colors.dress]
  for (let p = start; p < end; p++) {
    const value = mask[p]
    if (!value) continue
    const tone = value > 0 ? h : d,
      k = Math.abs(value) * 3
    for (let j = 0; j < 3; j++) pixels[4 * p + j] = tone[k + j]
  }
}
