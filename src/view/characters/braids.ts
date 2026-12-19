import type { Ctx } from '../art.ts'
import { cellOrigin, frameHeight, frameWidth } from './fullBody.ts'

// Sprite layers in the artist's original, unmirrored cell coordinates.
// The grayscale of new fabric gives its shade in the clothing palette.
const ink = '#29191a'
const cream = '#ffe6cb'
function shape(c: Ctx, color: string, path: string, border = 0) {
  const p = new Path2D(path)
  c.fillStyle = color
  c.fill(p)
  if (border) {
    c.lineJoin = 'round'
    c.lineWidth = border
    c.strokeStyle = ink
    c.stroke(p)
  }
}

function cut(c: Ctx, path: string) {
  c.save()
  c.globalCompositeOperation = 'destination-out'
  shape(c, ink, path)
  c.restore()
}

// Both styles use the same head and stride in front and profile. Register
// each complete drawing at its soles before making the dye mask.
export type BraidArt = {
  front: CanvasImageSource
  side: CanvasImageSource
  rear: CanvasImageSource
  outfit?: Outfit
}
type Drawing = [
  cell: number,
  left: number,
  top: number,
  width: number,
  height: number,
  x: number,
  w: number,
  h: number,
]
// prettier-ignore
const drawings: Record<'front' | 'side' | 'rear', Drawing[]> = {
  front: [
    [3,137,24,227,445,74,92,180], [12,653,24,227,445,74,92,180], [13,1166,24,227,445,74,92,180],
    [21,114,609,390,365,62,157,147], [24,627,609,340,365,62,137,147],
  ],
  side: [
    [18,101,21,205,394,70,89,180], [0,544,21,243,394,69,109,180],
    [1,1009,21,202,394,70,89,180], [2,1443,25,252,390,65,112,180],
    [19,74,469,288,393,56,128,177], [4,550,464,214,398,72,93,180],
    [14,1008,466,231,397,72,101,180], [20,1458,464,217,403,74,96,180],
  ],
  rear: [
    [9,129,20,186,390,77,86,180], [10,562,20,200,390,72,92,180],
    [5,1014,21,191,389,76,88,180], [11,1449,25,208,385,70,96,177],
    [15,127,471,262,384,74,123,180], [16,544,482,320,373,62,150,175],
    [17,1012,474,294,382,70,139,180],
  ],
}

export function braidPoses(c: Ctx, kind: 'rest' | 'poses', art: BraidArt) {
  c.imageSmoothingQuality = 'high'
  if (kind === 'rest' && !art.outfit) {
    c.clearRect(128, 128, 256, 128)
    c.drawImage(art.front, 1177, 677, 207, 297, 151, 135, 82, 118)
    c.drawImage(art.rear, 1460, 596, 196, 260, 276, 135, 89, 118)
  }
  if (kind !== 'poses') return
  for (const direction of ['front', 'side', 'rear'] as const) {
    if (art.outfit && direction === 'rear') continue
    for (const [cell, left, top, width, height, offset, w, h] of drawings[direction]) {
      const { x, y } = cellOrigin(cell)
      c.clearRect(x, y, frameWidth, frameHeight)
      c.drawImage(art[direction], left, top, width, height, x + offset, y + 192 - h, w, h)
    }
  }
  if (art.outfit) {
    // The flask is raised in 26. Continue the pleats under the cape from
    // the previous drawing, where the original plait stops at the waist.
    const from = cellOrigin(25),
      to = cellOrigin(26)
    c.drawImage(c.canvas, from.x + 109, from.y + 130, 19, 24, to.x + 109, to.y + 129, 19, 24)
  }
}

type Outfit = { front: CanvasImageSource; back: CanvasImageSource }

// The cape sits under the chin, hands, weapons, and (in rear views) hair.
// Each cutout is traced on the original cell, before the left-facing mirror.
type Mount = [
  angle: number,
  x: number,
  y: number,
  w: number,
  h: number,
  foreground?: string,
  hemLift?: number,
]
// prettier-ignore
const mounts: Mount[] = [
  [2, 93, 80, 49, 57, 'M70 69H105L103 87L110 94L115 98L115 108L120 115L115 125L116 142H70Z'],
  [2, 93, 80, 49, 57, 'M70 69H105L103 87L111 95L118 100L117 108L121 115L118 124L117 142H70Z'],
  [1, 84, 76, 63, 63, 'M65 70H104L103 91L93 93L79 114L65 116Z M160 82H144L134 95L138 107L160 110Z'],
  [0, 79, 74, 82, 66, 'M93 60H147L142 74Q120 97 98 74Z M65 102L100 102L102 116L98 124L100 133L98 142H65Z M175 102L140 102L138 116L142 124L140 133L142 142H175Z', 5],
  [1, 85, 76, 80, 63, 'M105 60H157L153 74Q134 95 114 77Z M75 103L109 103L111 118L108 125L111 133L106 145H75Z M172 101H146L145 115L148 127V142H172Z', 5],
  [4, 85, 78, 65, 67, 'M88 63H131L133 88L132 116L135 136H113L114 116L115 97L111 95L107 112L109 138H81V77Z'],
  [1, 87, 81, 72, 60, 'M102 57H156L154 81Q136 96 114 80Z M132 118L142 101L152 92L181 104V136H142Z M74 126L99 117L110 124L111 150H72Z'],
  [1, 62, 88, 75, 58, 'M77 62H141L137 85Q118 107 95 87Z M129 98H166V120H137Z'],
  [1, 98, 79, 71, 66, 'M112 60H164L159 79Q144 95 123 80Z M87 127L104 116L124 121L150 140V163H90Z'],
  [3, 80, 73, 80, 60, 'M88 58H152L148 90L148 132H127L126 110L128 83H112L113 110L112 132H91L91 104L94 87Z'],
  [3, 80, 72, 82, 54, 'M87 58H154L152 88L152 124H128L128 82H113L114 110L112 125H91L89 103L93 88Z'],
  [5, 83, 78, 68, 51, 'M61 60H124L119 98L118 108L111 121H96L94 108L87 105L86 118H62Z M131 100L144 88H158V119H135Z'],
  [0, 79, 74, 82, 61, 'M94 61H146L140 74Q121 94 98 74Z M68 100L94 100L96 115L100 120L101 130L96 143H68Z M172 100L140 100L138 116L142 124L140 133L142 142H172Z', 5],
  [0, 80, 76, 82, 65, 'M94 60H146L140 72Q121 94 98 73Z M65 104L100 104L102 116L98 124L100 133L98 142H65Z M137 104L146 97L158 101L166 120L150 129L142 119Z', 5],
  [1, 85, 76, 77, 61, 'M104 60H162L159 77Q137 93 117 79Z M70 87H80L90 97L102 101L108 102L104 114L83 127H70Z M148 91L156 86H180V125H149Z', 5],
  [4, 82, 80, 76, 62, 'M86 62H139L137 94L141 119L143 143H121L118 103L115 94L114 120L111 145H92L91 119L97 91Z'],
  [3, 83, 82, 77, 62, 'M90 64H145L143 100L148 121L147 148H126L124 109L120 96L116 100L119 130L111 146H96L95 122L99 97Z'],
  [3, 81, 81, 78, 63, 'M86 62H146L140 97L147 117L146 144H124L120 95L117 95L115 121L111 143H93L94 112L98 91Z'],
  [2, 92, 75, 54, 60, 'M98 64H156L150 78Q138 90 124 80Z M89 112L107 96L116 96L123 105L126 117L120 132H91Z'],
  [2, 104, 85, 50, 56, 'M71 74H124L120 88L101 99L79 114H58Z M94 106L115 92L128 92L131 101L121 108L93 117Z M142 113L152 104H184V135H153Z'],
  [1, 85, 76, 77, 62, 'M98 59H154L148 73Q132 91 109 74Z M70 87H80L90 97L102 101L108 102L104 114L83 127H70Z M148 91L156 86H180V125H149Z', 5],
  [1, 103, 105, 61, 52, 'M126 85H185L179 113Q160 126 142 111Z M65 125L114 107L123 116L116 135L136 137L142 155L111 177H65Z M151 136L161 118L188 159L160 153Z'],
  [1, 86, 76, 73, 64, 'M101 57H154L151 78Q135 94 115 79Z M140 99L150 87H180V125H149Z M70 122L97 117L109 135L91 148H70Z'],
  [1, 87, 76, 71, 62, 'M98 52H174V120L143 111L135 83L118 81Z M61 126L99 118L109 138L95 150H60Z'],
  [1, 105, 107, 60, 53, 'M122 91H185L176 115Q164 127 143 114Z M63 133L114 106L128 116L117 137L138 140L145 160H63Z M155 139L164 122L188 155L168 160Z'],
  [1, 89, 78, 72, 61, 'M102 55H156L154 76Q135 94 114 78Z M142 104L152 87H179V130L150 127Z M66 123L98 117L110 129V150H67Z'],
  [1, 89, 77, 72, 65, 'M100 58H157L153 78Q135 91 113 78Z M148 86L170 68H182V126H153Z M60 123L98 115L109 129V156H60Z'],
]

// Tight bounds of the three drawings on each transparent strip.
const garments = [
  [44, 50, 650, 633],
  [786, 50, 612, 633],
  [1585, 50, 433, 633],
  [52, 49, 621, 632],
  [800, 49, 565, 638],
  [1562, 49, 473, 635],
]
function wayfarer(c: Ctx, outfit: Outfit, [angle, x, y, w, h, foreground, hemLift = 0]: Mount) {
  const [u, v, width, height] = garments[angle]
  const strip = angle < 3 ? outfit.front : outfit.back
  c.save()
  if (foreground) c.clip(new Path2D('M0 0H512V600H0Z ' + foreground), 'evenodd')
  c.imageSmoothingQuality = 'high'
  if (hemLift) {
    // Shorten the cape above the puff sleeves. Stretch only the tunic
    // between its hem and the belt so the buckle stays at the waist.
    const hem = Math.round(height * 0.52)
    const waist = Math.round(height * 0.62)
    const capeHeight = Math.round(h * 0.52) - hemLift
    const belt = Math.round(h * 0.62)
    c.drawImage(strip, u, v, width, hem, x, y, w, capeHeight)
    c.drawImage(strip, u, v + hem, width, waist - hem, x, y + capeHeight, w, belt - capeHeight)
    c.drawImage(strip, u, v + waist, width, height - waist, x, y + belt, w, h - belt)
  } else c.drawImage(strip, u, v, width, height, x, y, w, h)
  c.restore()
}

// Where a profile is missing the near plait, use the matching one
// from the straight-on drawing. Follow the stride from nape to ribbon.
type Plait = [cell: number, x: number, y: number, endX: number, endY: number]
// prettier-ignore
const trailing: Plait[] = [
  [0,102,77,82,130], [1,102,77,87,129], [19,111,82,66,104], [14,100,77,66,112], [18,102,74,85,129], [2,102,73,69,117], [4,100,77,74,127], [20,99,75,69,119],
  [6,101,80,71,128], [7,79,84,47,124], [8,111,75,80,126],
  [21,120,105,84,144], [24,124,106,86,145], [22,102,78,73,130],
  [23,100,78,71,129], [25,105,79,74,130], [26,107,79,76,131],
]
function plaits(image: ImageData, mask: Int16Array) {
  const { width, data } = image
  const source = cellOrigin(9)
  for (const [cell, x, y, endX, endY] of trailing) {
    const target = cellOrigin(cell)
    const length = Math.hypot(endX - x, endY - y)
    const sin = (endX - x) / length,
      cos = (endY - y) / length
    for (let row = -9; row < endY - y + 9; row++) {
      for (let col = endX - x - 9; col <= 9; col++) {
        const dy = Math.floor(((row * cos + col * sin) * 54) / length)
        if (dy < 0 || dy >= 54) continue
        const dx = Math.round(col * cos - row * sin)
        const radius = dy < 31 ? 8 : dy < 41 ? 9 : Math.min(7, 55 - dy)
        if (Math.abs(dx) > radius) continue
        const from = (source.y + 76 + dy) * width + source.x + 102 + dx
        const to = (target.y + y + row) * width + target.x + x + col
        // The near sleeve and fist pass in front of trailing hair.
        if (cell !== 18 && cell !== 0 && cell !== 1 && cell !== 19 && data[to * 4 + 3] > 100) continue
        if (Math.abs(dx) === radius || dy === 53) {
          data.set([41, 25, 26, 255], to * 4)
          mask[to] = 0
          continue
        }
        mask[to] = mask[from]
        data.copyWithin(to * 4, from * 4, from * 4 + 4)
      }
    }
  }
}

function seated(c: Ctx, outfit: Outfit) {
  c.save()
  c.translate(0, 128)
  cut(c, 'M13 68L45 64L45 82L29 109H13Z M114 68L85 64L85 82L101 109H114Z')
  shape(c, '#737373', 'M46 66L41 79L48 83L40 92L31 104L34 82Z M82 66L87 79L80 83L88 92L97 104L94 82Z', 2)
  shape(c, cream, 'M41 70L50 71L45 80L38 85L37 78Z M87 70L78 71L83 80L90 85L91 78Z', 2)
  wayfarer(c, outfit, [0, 30, 62, 70, 44, 'M40 77L51 70L56 68L73 68L86 74L90 82L100 105L29 105Z'])
  c.translate(128, 0)
  wayfarer(c, outfit, [
    1,
    31,
    60,
    54,
    39,
    'M10 60H50L39 84L32 104H10Z M47 69L59 64L87 67L90 86L55 103L54 89L62 84L47 79Z',
  ])
  c.translate(128, 0)
  wayfarer(c, outfit, [4, 25, 61, 60, 40, 'M15 46H62L43 84L30 100H15Z M56 72L67 65H100V101H54L51 82Z'])
  c.restore()
}

// The forward dress drawings tuck the inside edge of each puff sleeve
// behind a plait. Complete the exposed sleeve and cuff for the cape.
function sleeve(c: Ctx, x: number, y: number, scaleX: number) {
  c.save()
  c.translate(x, y)
  c.scale(scaleX, 1)
  shape(c, '#f2b493', 'M-6 19Q-12 24-8 31Q-4 38 3 35Q12 32 9 25L6 18Z', 3)
  shape(c, '#ffdcc0', 'M-6 22Q-9 28-4 32Q3 35 7 28L6 23Z')
  shape(c, '#bf856a', 'M-8 14L-8 21Q-1 24 7 21L9 14Z', 2)
  shape(c, '#fcdbbd', 'M-7 16L-6 20Q-2 22 5 20V16Z')
  shape(c, '#c29178', 'M-6 -6Q-9 -1-12 6Q-16 12-9 16Q-5 18 1 16Q9 19 11 12L9 -4Z', 3)
  shape(c, cream, 'M-5 1Q-8 4-11 9Q-13 13-8 14L-5 9Q-6 16 0 15L3 9Q2 16 6 13Q10 8 5 2Z')
  shape(c, '#fff2db', 'M-6 4Q-9 8-9 11L-6 10L-2 5Z')
  c.restore()
}

export function backBraids(
  c: Ctx,
  kind: 'rest' | 'poses',
  image: ImageData,
  mask: Int16Array,
  outfit: Outfit,
) {
  const { width, height, data } = image
  if (kind === 'poses') {
    for (const [i, mount] of mounts.entries()) {
      const { x, y } = cellOrigin(i)
      c.save()
      c.translate(x, y)
      if (i === 3 || i === 13) sleeve(c, 90, 104, 1)
      if (i === 3 || i === 12) sleeve(c, 150, 104, -1)
      if (i === 4) {
        sleeve(c, 154, 99, -0.8)
        sleeve(c, 98, 103, 1)
      }
      if (i === 8) shape(c, cream, 'M147 104L155 100L158 121L153 129L146 124Z', 2)
      // The bent arm reveals the underside of the sleeve below the fist.
      if (i === 13) {
        shape(c, '#c29178', 'M143 115Q155 118 160 108Q166 117 154 123Q146 127 143 115Z', 2)
        shape(c, cream, 'M146 117Q155 118 160 112Q161 120 150 122Z')
      }
      if (i === 14 || i === 20) {
        shape(c, ink, 'M136 86H148L151 102L150 121L146 125L139 123Z')
        shape(c, '#c29178', 'M149 99Q154 109 164 108Q162 119 150 118L146 114Z', 2)
        shape(c, cream, 'M152 107Q156 111 161 110Q158 115 151 115Z')
      }
      wayfarer(c, outfit, mount)
      c.restore()
    }
  } else seated(c, outfit)
  const pixels = c.getImageData(0, 0, width, height).data
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2]
    // Reading back the canvas can round otherwise untouched pixels.
    if (
      pixels[i + 3] === data[i + 3] &&
      Math.abs(r - data[i]) <= 2 &&
      Math.abs(g - data[i + 1]) <= 2 &&
      Math.abs(b - data[i + 2]) <= 2
    )
      continue
    // Keep the original shade at antialiased edges of the neckline.
    if (
      mask[i / 4] > 0 &&
      r > g + 15 &&
      g > b + 8 &&
      Math.abs(data[i] - r) < 35 &&
      Math.abs(data[i + 1] - g) < 35 &&
      Math.abs(data[i + 2] - b) < 35
    )
      continue
    mask[i / 4] =
      r === g && g === b ? -r : g > r + 6 && b > r + 6 ? -Math.min(255, Math.round((g + b) * 0.84)) : 0
  }
  data.set(pixels)
  if (kind === 'poses') plaits(image, mask)
}
