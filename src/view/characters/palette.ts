import { pinShade } from './hairpins.ts'
import { random, type Identity } from '../../sim/model.ts'
import { frameWidth, frameHeight, columns } from './fullBody.ts'
import { modelFor, type Braids } from './motion.ts'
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
// In the Wayfarer portrait the braids end behind the collar. Keep the
// neck, ears, blush, star clasp and gold piping outside the hair dye.
// prettier-ignore
const wayfarerHair = [
  0,0,512,0,512,475,356,475,357,432,305,406,305,393,347,356,353,332,349,329,
  359,288,358,272,332,231,324,213,305,213,290,242,273,253,289,217,291,148,
  223,148,224,217,245,254,225,242,209,213,190,213,175,245,156,261,163,305,
  180,331,167,331,171,354,210,393,210,406,155,436,155,475,0,475,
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

function saoriHair(sheet: Sheet, cell: number, x: number, y: number, forward: boolean) {
  if (sheet === 'face') {
    if (y > 475 && (x < 113 || x > 397)) return false
    if (y > 276 && y < 336 && ((x > 116 && x < 139) || (x > 377 && x < 400))) return false
    return inside(x, y, portraitHair)
  }
  if (forward && cell === 2) return inside(x, y, seatedRear)
  if (forward && cell === 1) return inside(x, y, seatedForward)
  return inside(x, y, seatedBraids[cell])
}

// prettier-ignore
const seatedRear = [0,0,128,0,128,48,93,52,80,59,69,60,72,67,49,67,44,65,38,70,30,77,0,77]
// prettier-ignore
const seatedForward = [0,0,128,0,128,66,79,66,84,53,79,35,68,35,61,48,53,54,56,66,47,66,40,82,39,103,0,103]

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

// The bob and dress share plum shadows. Protect the irises in each
// drawing, including the two lowered heads in the picking poses.
// prettier-ignore
const yumiEyes = [
  [139,65], [141,65], [139,61], [108,64,132], [123,64,141], [149,66],
  [132,69], [113,76,132], [139,65], [], [], [152,67],
  [108,65,133], [109,67,135], [133,70,156], [], [], [],
  [140,64], [148,71], [124,64,143], [164,98,182], [125,65,144], [127,64,146],
  [168,99,186], [132,64,151], [],
]

// Lower edge of Saori's hair, including the two braids. Skin and blonde
// highlights overlap in hue, especially around the ear and in the picking poses.
// prettier-ignore
const saoriLocks = [
 [40,79,83,80,70,134,85,134,92,106,106,85,115,89,128,112,136,112,132,90,105,79,102,69,120,64,134,37,141,44,144,64,170,64],
 [40,74,99,85,89,130,99,130,108,99,116,85,129,100,139,112,142,104,130,83,114,76,110,66,130,58,142,35,151,46,151,70,170,70],
 [40,78,102,84,109,110,109,142,122,142,126,113,121,93,131,96,137,86,121,76,120,64,135,58,143,35,150,47,151,63,170,63],
 [40,95,91,93,97,134,111,134,110,85,100,78,99,61,110,49,113,36,126,36,131,52,141,61,140,77,130,85,129,134,143,134,149,95,200,95],
 [40,85,100,87,111,103,111,135,125,135,123,85,113,78,111,64,125,58,138,35,147,42,150,63,149,78,136,85,143,102,145,133,157,133,152,103,151,91,200,80],
 [40,82,91,87,89,137,106,137,111,94,115,97,117,136,130,136,132,93,146,101,154,106,147,87,139,82,130,79,130,68,143,58,150,42,152,51,153,65,180,64],
 [40,88,94,94,105,106,105,119,119,120,121,87,114,84,103,82,103,73,113,72,116,84,125,89,122,70,128,60,133,45,134,41,145,43,149,53,147,67,151,78,145,90,132,90,141,108,149,97,143,86,165,78,166,35],
 [40,93,72,94,75,142,87,142,93,102,91,89,80,87,79,80,90,78,94,89,102,92,99,76,108,58,111,48,119,49,125,60,122,81,125,89,140,88,140,42],
 [40,86,104,89,119,118,132,118,132,87,124,80,114,80,114,72,124,70,128,81,136,87,133,67,140,56,145,40,152,43,159,52,157,73,151,89,138,88,146,117,149,134,160,136,158,103,151,89,190,77],
 [40,80,94,83,95,131,110,131,112,83,128,83,130,131,146,131,146,87,200,78],
 [40,76,94,82,95,124,110,124,112,79,130,79,132,124,149,124,147,78,200,70],
 [40,112,70,119,91,114,100,92,101,122,116,122,119,95,137,83,133,70,148,58,154,44,161,51,161,70,185,70],
 [40,86,92,85,101,124,112,124,112,82,101,77,100,60,111,48,115,38,126,38,130,49,141,61,140,76,129,82,132,125,145,125,146,86,200,85],
 [40,83,97,82,102,138,113,138,111,79,100,72,99,57,111,47,116,37,126,37,133,50,141,56,139,72,131,80,134,139,145,139,139,87,200,84],
 [40,110,77,107,99,88,111,85,114,104,124,104,123,81,109,71,108,69,127,62,139,40,151,47,157,63,153,82,142,87,145,99,152,96,153,86,200,78],
 [40,85,93,90,93,145,111,145,114,89,117,93,123,144,142,144,135,94,148,88,147,68,154,55,156,49,156,74,185,74],
 [40,87,99,91,101,144,116,144,116,93,122,94,134,143,145,143,141,90,170,83],
 [40,84,98,89,96,144,113,144,117,89,123,89,131,144,147,144,140,90,182,85],
 [40,86,100,90,105,102,117,90,130,103,131,137,141,137,138,95,121,78,110,77,108,68,124,63,141,39,149,41,151,65,170,65],
 [40,114,76,110,111,91,123,89,139,110,144,106,139,90,122,78,120,73,138,66,152,39,159,42,163,64,180,64],
 [40,84,101,81,108,110,106,138,119,138,121,81,103,72,101,60,115,57,132,34,141,34,150,56,149,73,135,81,141,139,151,139,144,86,170,81],
 [40,108,115,107,124,138,138,138,143,118,143,149,158,149,155,122,143,116,131,109,130,103,149,98,166,69,175,77,174,113,205,113],
 [40,93,100,96,110,111,110,120,122,120,122,88,110,80,104,78,102,70,111,65,115,80,126,86,123,62,133,53,140,36,149,40,153,55,150,75,144,84,131,88,142,107,146,94,144,87,165,83],
 [40,86,99,94,111,105,111,114,124,114,121,87,102,76,102,68,110,65,115,78,124,83,121,63,137,35,148,39,152,54,150,75,158,75,166,81],
 [40,108,117,107,130,139,142,139,144,125,146,149,157,149,158,122,140,113,136,103,155,98,167,70,178,76,180,108,210,108],
 [40,86,98,88,113,119,122,119,120,82,105,78,102,70,111,66,115,78,126,85,122,64,138,36,149,39,154,54,150,82,133,85,144,107,151,100,147,84,161,81],
 [40,86,105,93,114,100,113,151,127,151,126,92,106,75,104,69,114,68,117,79,130,84,124,64,139,36,148,36,152,54,151,68,160,69,160,81,134,86,148,106,154,96,145,82,174,80],
].map(edge => [40,0,...edge,210,0])

// The forward-braid drawings share head shapes within each stride.
// In rear views the plaits wrap over the sleeves, either side of the collar.
// prettier-ignore
const straight = [50,0,50,91,94,91,95,132,110,132,111,85,101,77,99,62,109,53,115,38,126,38,132,54,140,62,140,77,129,85,130,132,145,132,146,90,190,90,190,0]
// prettier-ignore
const profile = [50,0,50,89,113,89,122,107,124,134,141,134,140,102,124,80,124,68,132,53,139,40,145,54,146,73,175,73,175,0]
// prettier-ignore
const diagonal = [50,0,50,87,105,87,109,106,108,131,123,131,124,82,116,77,116,62,128,53,136,35,148,48,150,71,139,83,143,131,157,131,156,76,190,76,190,0]
// prettier-ignore
const lowered = [50,0,50,109,116,109,124,141,142,141,144,165,155,165,158,121,148,114,146,96,156,84,159,74,168,76,171,94,168,108,183,108,183,0]
// prettier-ignore
const strideLocks: Partial<Record<number, number[]>> = {
  0: profile, 1: profile, 18: profile,
  2: [50,0,50,88,116,88,119,133,132,133,132,93,125,77,126,65,136,43,142,53,144,69,180,69,180,0],
  3: straight, 12: straight, 13: straight,
  4: diagonal, 14: diagonal, 20: diagonal,
  19: [50,0,50,90,125,90,133,112,143,112,134,82,136,65,149,42,155,56,156,70,180,70,180,0],
  21: lowered, 24: lowered,
}

// prettier-ignore
const forwardLocks: Partial<Record<number, number[]>> = {
  ...strideLocks,
  5: [50,0,50,100,100,100,110,87,118,92,128,96,152,110,152,90,137,86,124,74,137,61,146,45,151,64,180,64,180,0],
  9: [50,0,50,101,87,101,101,92,111,82,120,81,130,82,140,92,153,101,180,101,180,0],
  10: [50,0,50,86,96,86,105,89,111,80,120,79,130,81,138,90,154,93,180,93,180,0],
  11: [50,0,50,102,91,102,110,88,115,90,120,93,128,96,149,102,151,93,136,85,124,75,139,61,148,46,154,66,180,66,180,0],
  15: [50,0,50,108,87,108,103,99,112,89,126,97,135,100,154,110,153,97,138,86,125,72,141,61,149,49,152,66,165,66,165,0],
  16: [50,0,50,109,85,109,102,98,110,90,120,89,130,90,139,95,150,90,159,83,159,0],
  17: [50,0,50,106,84,106,98,99,108,88,119,86,130,89,140,98,154,106,165,106,165,0],
}

function dressMaterial(
  model: 'Yumi' | 'Saori',
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  braids?: Braids,
) {
  const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
  const px = x % frameWidth,
    py = y % frameHeight
  const kneeling = index === 21 || index === 24
  if (model === 'Yumi') {
    if (b <= g + 3 || r <= g + 5) return 0
    const [first, row, second] = yumiEyes[index]
    if (Math.abs(py - row) <= 9 && (Math.abs(px - first) <= 6 || Math.abs(px - second) <= 5)) return 0
    if (py < (kneeling ? 117 : 92)) return 1
    return py < 170 ? -1 : 0
  }
  const gold = g - b,
    warm = r - g
  if (index === 22 && px >= 151 && py > 78 && py < 117) return 0
  if (py >= (kneeling ? 114 : 81) && py < 168 && gold > 6 && warm < gold * 0.85 && r < 181 && b < 135)
    return -1
  if (py > (kneeling ? 165 : 151) || gold < 4 || warm < 4 || g < 22 || b > 222) return 0
  if (r > 216 && b > 142 && gold < 36) return 0
  const edge = braids === 'forward' ? forwardLocks[index] : braids && strideLocks[index]
  return inside(px, py, edge ?? saoriLocks[index]) ? 1 : 0
}

// Position separates similarly colored materials. Within each region the
// source hue excludes lace, leather, eyes, skin and the weapon.
function material(
  model: Featured,
  sheet: Sheet,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  braids?: Braids,
) {
  if (model === 'Akane') return akaneMaterial(sheet, x, y, r, g, b)
  if (model === 'Kazuki') return kazukiMaterial(sheet, x, y, r, g, b)
  if (model === 'Maki') return makiMaterial(sheet, x, y, r, g, b)
  if (model === 'Daisuke') return daisukeMaterial(sheet, x, y, r, g, b)
  if (model === 'Ryota') return ryotaMaterial(sheet, x, y, r, g, b)
  if (model === 'Tatsuya') return tatsuyaMaterial(sheet, x, y, r, g, b)
  if (sheet === 'poses') return dressMaterial(model, x, y, r, g, b, braids)
  const face = sheet === 'face',
    rest = sheet === 'rest'
  const cell = face ? 0 : Math.floor(x / 128)
  if (rest) {
    const row = y < 128 ? 'Yumi' : 'Saori'
    if (model !== row) return 0
    y %= 128
  }
  if (model === 'Yumi') {
    if (b <= g + 3 || r <= g + 5) return 0
    if (face) {
      if (y >= 485) return -1
      if (y > 260 && y < 340 && x > 133 && x < 328) return 0
      return 1
    }
    return y < (cell === 2 ? 68 : 73) ? 1 : -1
  }
  const px = face ? x : x % 128
  if (face && braids === 'back') {
    if (y > 403 && g > r + 5 && b > r + 5) return -1
    if (y > 193 && y < 215 && ((x > 198 && x < 207) || (x > 309 && x < 319))) return 0
    if (y > 276 && y < 334 && ((x > 120 && x < 142) || (x > 371 && x < 395))) return 0
    return r > g + 4 && g > b + 4 && inside(x, y, wayfarerHair) ? 1 : 0
  }
  if (
    y >= (face ? 510 : 66) &&
    g - b > 7 &&
    r - g < Math.max(11, g * 0.17) &&
    g - b > (r - g) * 1.4 &&
    r < 185 &&
    b < 144
  ) {
    return -1
  }
  if (g - b < 5 || r - g < 4 || g < 24 || b > 223) return 0
  return saoriHair(sheet, cell, px, y, braids === 'forward') ? 1 : 0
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
export function dyeMask(
  model: Featured,
  sheet: Sheet,
  pixels: Uint8ClampedArray,
  width: number,
  braids?: Braids,
) {
  const mask = new Int16Array(pixels.length / 4)
  const portrait = sheet === 'face'
  const [hairMid, dressMid] = {
    Yumi: portrait ? [78, 86] : sheet === 'poses' ? [91, 110] : [96, 105],
    Saori: sheet === 'poses' ? [193, 117] : [196, portrait ? (braids === 'back' ? 85 : 112) : 135],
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
    const x = p % width,
      y = Math.floor(p / width)
    if (model === 'Yumi' && sheet !== 'face' && r > 40) {
      const index = Math.floor(y / frameHeight) * columns + Math.floor(x / frameWidth)
      const shade =
        sheet === 'rest' ? pinShade('rest', x, y) : pinShade(index, x % frameWidth, y % frameHeight)
      if (shade) {
        mask[p] = shade
        continue
      }
    }
    const kind = material(model, sheet, x, y, r, g, b, braids)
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
