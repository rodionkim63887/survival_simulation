import { random } from '../sim/model.ts'
export type Ctx = CanvasRenderingContext2D
export function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}
export function pen(c: Ctx) {
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
    for (let i = -ry; i <= ry; i++) {
      const d = Math.round(rx * Math.sqrt(1 - (i * i) / (ry + 0.32) ** 2))
      box(x - d, y + i, 2 * d + 1, 1, color)
    }
  }
  const pixels = (x: number, y: number, rows: string[], ink: Record<string, string>) => {
    rows.forEach((row, j) =>
      [...row].forEach((p, i) => {
        if (ink[p]) box(x + i, y + j, 1, 1, ink[p])
      }),
    )
  }
  return { box, oval, pixels }
}

const clothes = [
  '#fa7660',
  '#62b6fd',
  '#ffca44',
  '#ab80ef',
  '#42c7a7',
  '#ec789e',
  '#fc9544',
  '#faf2dd',
  '#5286df',
  '#92d757',
]
const hair = [
  ['#432833', '#844840', '#b5684c', '#e99865'],
  ['#252036', '#37304f', '#514567', '#76618b'],
  ['#673a2e', '#c47537', '#ffb64c', '#ffe588'],
  ['#4c435d', '#afa7bf', '#e3deed', '#fffaf7'],
  ['#512639', '#ac4140', '#e85a43', '#ff9b59'],
]
export function appearance(id: number) {
  const model: number = id % 2 === 0 ? 2 : 0
  const [o, b, m, h] = hair[(id * 7 + Math.floor(id / 5)) % 5],
    skin = id % 7 === 0 ? '#d99062' : id % 3 === 0 ? '#f5b583' : '#ffd3a1'
  const ink = {
    o,
    b,
    m,
    h,
    k: '#302331',
    s: skin,
    f: '#e99476',
    e: '#221f31',
    w: '#fff5db',
    t: clothes[(id * 3 + Math.floor(id / 6)) % 10],
    p: '#433855',
  }
  return { model, ink }
}
export function character(id: number, frame = 0) {
  const c = surface(18, 21),
    { box, pixels } = pen(c)
  const { model, ink } = appearance(id)
  const { o, b, m } = ink
  const up = frame ? 1 : 0
  pixels(
    4,
    12 - up,
    ['.kkkkkkkk.', '.ktkwkwtk.', 'ktttwwtttk', 'ksttttttsk', 'kskttttksk', '.kppppppk.', '..kkkkkk..'],
    ink,
  )
  box(6, 18 - (frame === 1 ? 1 : 0), 2, 2, ink.k)
  box(10, 18 - (frame === 2 ? 1 : 0), 2, 2, ink.k)
  if (model === 1 || model === 3) {
    box(2, 8 - up, 14, 7, o)
    box(3, 7 - up, 12, 7, b)
  }
  if (model === 4) {
    box(1, 5 - up, 16, 5, o)
    box(2, 6 - up, 14, 3, m)
  }
  const tops = [
    [
      '.....oo..oo....',
      '...oommoommo...',
      '..ommmmmmmmmo..',
      '.omhhmmmmhhmmo.',
      'oommmhmmmmmmmo.',
      '.ombmmmbmmmmboo',
      '.obbmmbsmmbbbo.',
      '.obbbssfsbsbbo.',
    ],
    [
      '...............',
      '.....ooooo.....',
      '...oommmmmoo...',
      '..ommmmmmmmmo..',
      '.omhmmhhmmhmmo.',
      '.ommmmmbmmmmmo.',
      '.obbmmbmbbmbbo.',
      '.obbbsbsbsbbbo.',
    ],
    [
      '........o......',
      '...oo.oomo.....',
      '..ommommmmmoo..',
      '..ommmmmmmmmo..',
      '.omhhmmhhhmmmo.',
      '.ommmmmmmmmmboo',
      'oobmmbmmbmmmbbo',
      '.obmbssbssbmbo.',
    ],
    [
      '...............',
      '.....oooooo....',
      '...oommmmmmoo..',
      '..ommmhhhhmmo..',
      '.ohhmmmmmmmmmo.',
      '.ommmmbmmmmmmo.',
      '.ommbmsbmmmbbo.',
      '.ombssfsbssbbo.',
    ],
    [
      '..ooo.....ooo..',
      '.ommmooooommmo.',
      '.omommmmmmmomo.',
      '..ommmmmmmmmo..',
      '.omhhmmmmhhmmo.',
      '.ommmmhmmmmmmo.',
      '.obbmmmbmbbbbo.',
      '.obbsmbsbsfsbo.',
    ],
  ]
  pixels(
    1,
    1 - up,
    [
      ...tops[model],
      '.obssesssessbo.',
      '.obfsesssesfbo.',
      '..offsssssffo..',
      '...ossssssso...',
      '....ooooooo....',
    ],
    ink,
  )
  return c.canvas
}

export function berry() {
  const c = surface(15, 14),
    { pixels } = pen(c)
  pixels(
    0,
    0,
    [
      '........oo.....',
      '...oo..olo..oo.',
      '..olgo.ogo.olo.',
      '.oogggogggggo..',
      'olgggggoorrgoo.',
      'oggrrogrrwroglo',
      '.orwrrogrrrogo.',
      'ogorrroggogoggo',
      'olgooggrrogggo.',
      '.ogggorwrrolgo.',
      '..ooggorrrogo..',
      '....oooooooo...',
    ],
    { o: '#285335', l: '#a9e145', g: '#599f32', r: '#ed3245', w: '#ffba87' },
  )
  return c.canvas
}
const leaves = [
  ['#235532', '#30743c', '#41923c', '#67b33f', '#a4d64c', '#cee963'],
  ['#164f39', '#1d6840', '#298541', '#49a643', '#80c846', '#afe259'],
  ['#285830', '#427937', '#619332', '#87b836', '#b9d640', '#e5e961'],
  ['#134c43', '#196341', '#257c49', '#359752', '#56b85b', '#8fd460'],
]
export function tree(seed: number, pine = false, bush = false) {
  const c = surface(56, 68),
    { box, oval } = pen(c),
    r = random(seed * 1337 + 413)
  const colors = leaves[seed % 4]
  oval(28, 60, bush ? 12 : 21, bush ? 4 : 6, '#21492e50')
  oval(28, 60, bush ? 8 : 12, 3, '#12392250')
  if (!bush) {
    box(24, 40, 9, 21, '#49312b')
    box(23, 57, 12, 4, '#49312b')
    box(26, 43, 5, 16, '#905338')
    box(26, 54, 2, 4, '#c57d41')
  }
  if (pine) {
    for (let j = 0; j < 4; j++) {
      const y = 49 - j * 10,
        size = 18 - j * 3
      for (let i = -size; i <= size; i++) {
        const h = Math.round((size - Math.abs(i)) * 1.48) + 2
        const yy = y - Math.round(Math.abs(i) * 0.22) + Math.round(r() * 3)
        box(28 + i, yy - h, 1, h + 3, colors[0])
        box(28 + i, yy - h, 1, h, colors[1])
        if (h > 2) box(28 + i, yy - h, 1, h - 2, colors[2])
        if (h > 4) box(28 + i, yy - h, 1, h - 4 - r() * 2, colors[i < 2 ? 3 : 2])
        if (h > 8 && i <= 0) box(28 + i, yy - h, 1, h - 7 - r() * 2, colors[4])
      }
    }
  } else {
    function tuft(x: number, y: number, size: number, light: number) {
      oval(x, y, size + 1, size, colors[0])
      oval(x, y, size, size - 1, colors[1])
      oval(x - 1, y - 2, size - 1, size - 2, colors[light])
      oval(x - 2, y - 4, size - 3, size - 4, colors[light + 1])
      for (let i = 0; i < size * 2; i++) {
        const dx = Math.floor((r() - 0.5) * size * 1.8),
          dy = Math.floor((r() - 0.5) * size * 1.5)
        if (dx * dx + dy * dy > size * size * 0.8) continue
        box(
          x + dx - 1,
          y + dy,
          2 + Math.floor(r() * 3),
          r() < 0.4 ? 2 : 1,
          colors[Math.max(1, light + (dy < 0 ? 1 : 0) + (r() < 0.5 ? 1 : -1))],
        )
      }
    }
    if (bush) {
      tuft(23, 54, 7, 2)
      tuft(32, 54, 7, 2)
      tuft(27, 50, 7, 3)
    } else {
      oval(28, 34, 20, 20, colors[0])
      for (const [x, y, size, l] of [
        [28, 42, 12, 2],
        [15, 39, 9, 2],
        [40, 39, 10, 2],
        [31, 32, 11, 2],
        [16, 28, 10, 3],
        [39, 27, 10, 2],
        [26, 23, 11, 3],
        [31, 16, 9, 3],
        [22, 15, 8, 3],
      ]) {
        tuft(x + Math.floor(r() * 4) - 2, y + Math.floor(r() * 4) - 2, size, l)
      }
    }
  }
  return c.canvas
}

export function cabin(style: number) {
  const c = surface(64, 60),
    { box, oval } = pen(c)
  const dark = '#492e29',
    roof =
      style === 1
        ? ['#8a3932', '#ba4733', '#ec6a39', '#ffab54']
        : ['#813431', '#b8462d', '#d95830', '#ff9250']
  oval(32, 52, 31, 6, '#65412750')
  box(8, 26, 48, 28, dark)
  box(10, 30, 44, 21, '#a8552c')
  for (let j = 0; j < 4; j++) box(11, 34 + j * 4, 42, 3, '#db8a44')
  for (const x of [11, 38, 51]) {
    box(x, 31, 3, 21, dark)
    box(x, 33, 1, 17, '#935134')
  }
  box(20, 35, 13, 18, dark)
  box(22, 37, 9, 16, '#844129')
  for (let i = 0; i < 3; i++) box(23 + 3 * i, 38, 1, 14, '#aa6033')
  box(29, 45, 2, 2, '#ffdb66')
  box(18, 52, 17, 3, dark)
  box(19, 52, 15, 2, '#e3a358')
  box(41, 36, 10, 11, dark)
  box(43, 38, 6, 7, '#ffe080')
  box(45, 38, 1, 7, '#97502f')
  box(43, 41, 6, 1, '#97502f')
  box(40, 47, 12, 1, '#ffe397')
  box(42, 5, 9, 18, dark)
  box(44, 6, 5, 13, '#948276')
  box(41, 4, 11, 4, dark)
  box(42, 5, 9, 2, '#dbbe93')
  for (let y = 0; y < 24; y++) {
    const x = 22 - Math.floor(y * 0.82)
    box(x, 9 + y, 64 - 2 * x, 3, dark)
    if (y > 0) {
      box(x + 2, 9 + y, 60 - 2 * x, 1, roof[y % 5 === 0 ? 0 : y % 5 === 1 ? 3 : 2])
      for (let j = 26 + (Math.floor(y / 5) % 2) * 4; j < 60 - x; j += 7) box(j, y + 9, 1, 1, roof[1])
    }
  }
  for (let y = 0; y < 23; y++) {
    const dx = Math.floor(y * 0.85)
    box(23 - dx, 11 + y, dx * 2 + 1, 1, dark)
    if (dx > 3) box(26 - dx, 11 + y, dx * 2 - 5, 1, y % 4 === 0 ? '#95532b' : '#edac57')
    box(23 - dx, 11 + y, 2, 1, '#ffbb67')
    box(22 + dx, 11 + y, 2, 1, '#ffbb67')
  }
  box(19, 23, 9, 8, dark)
  box(21, 25, 5, 4, '#ffd06a')
  box(23, 25, 1, 4, dark)
  return c.canvas
}
