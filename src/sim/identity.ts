import { random, type Identity } from './model.ts'

const names = {
  Female: `Aiko Akari Akane Ami Anzu Asuka Aya Ayaka Ayumi Chika Chiyo Ema Emi Eri Fumika
  Hana Haruka Hikari Hina Honoka Ichika Izumi Kaede Kana Kanako Karin Kasumi Kayo Keiko
  Kiko Kiyomi Koharu Kokoro Kotone Mai Maki Mami Mana Mao Mari Mariko Mei Michiko Mika
  Miki Mina Minori Mio Misaki Mitsuki Miyu Momoka Nana Nao Natsumi Nozomi Reina Rika
  Riko Rin Rina Rio Sakura Saki Sayaka Shiori Sumire Suzu Tomoko Wakana Yui Yuka Yumi
  Yuna Yuri Yuzu Saori Kaori Mayu Hinako Nene Mizuki`,
  Male: `Akio Arata Atsushi Daichi Daiki Daisuke Eiji Fumiya Gen Goro Haru Haruto Hayato
  Hideki Hiro Hiroki Hiroshi Ichiro Isamu Itsuki Jiro Jun Kaito Kazuki Kazuya Ken Kenji
  Kenta Koji Kota Kyo Kyosuke Makoto Masaki Masato Minato Naoki Naoto Nobu Osamu Riku
  Ren Ryo Ryota Ryusei Satoshi Shun Sota Souta Shin Shinji Shota Susumu Tadao Taichi
  Taiga Takashi Takumi Taro Tatsuya Tetsu Tomoya Toru Toshi Yoshi Yuma Yuto Yuji Yusuke
  Yuta Yuya Shiro Shinobu Akira Masaru Gaku Haruki Keita Kosuke Ryu Sho Tsubasa`,
}

// Names share the seed, but drawing them never consumes a behavioral random number.
export function createRoster(seed: number, population: number): Identity[] {
  const draw = random(seed ^ 0x1d3a72e5)
  const pool = (['Female', 'Male'] as const).flatMap((sex) =>
    names[sex].split(/\s+/).map((name) => ({ sex, name })),
  )
  return Array.from({ length: population }, (_, i) => {
    const [identity] = pool.splice(Math.floor(draw() * pool.length), 1)
    return { id: i + 1, ...identity }
  })
}
