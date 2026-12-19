import { riverBank } from '../sim/world.ts'
import { type Agent, type World, type Event, type Plan, label, withNames, traits } from '../sim/model.ts'
import { groups, sample } from '../sim/stats.ts'
import { evidence, reliability } from '../sim/perception.ts'
import { foodProspect } from '../sim/foraging.ts'

export function clock(tick: number) {
  const minutes = 480 + Math.floor(tick * 0.6)
  const day = Math.floor(minutes / 1440) + 1
  return {
    day: 'Day ' + day,
    time: [Math.floor(minutes / 60) % 24, minutes % 60].map((n) => String(n).padStart(2, '0')).join(':'),
  }
}
const pct = (x: number) => Math.round(100 * x) + '%'
const row = (label: string, value: string | number) =>
  '<div class="row"><span>' + label + '</span><b>' + value + '</b></div>'
const title = (x: string) => '<h3>' + x + '</h3>'
const bar = (label: string, value: number, color: string, change?: number) =>
  '<div class="bar"><span>' +
  label +
  '</span><div><div style="width:' +
  pct(value) +
  ';background:' +
  color +
  '"></div></div><b>' +
  pct(value) +
  '</b>' +
  (change === undefined
    ? ''
    : '<small class="' +
      (change < 0 ? 'red' : '') +
      '">' +
      (Math.abs(change) < 0.0005 ? '0.0' : (change > 0 ? '+' : '') + (change * 100).toFixed(1)) +
      '</small>') +
  '</div>'
const target = (w: World, p: Plan) =>
  (p.item ?? '') +
  (p.other ? ' ' + label(w, p.other) : '') +
  (p.target ? ' (' + Math.round(p.target.x) + ', ' + Math.round(p.target.y) + ')' : '')
const empty = (x: string) => '<p>' + x + '</p>'
export function eventRows(events: Event[], personal = false) {
  return (
    events
      .map((e) => {
        const { day, time } = clock(e.tick)
        const text = personal ? e.text.replace(/ #\d+\b/g, '') : e.text
        const message =
          e.category === 'Combat'
            ? text.replace(/^(.+ and )(won|lost)$/, '<b>$1<span class="$2">$2</span></b>')
            : text
        const category = personal && e.category === 'World' ? 'Activity' : e.category
        return `<div class="entry">
          <div class="event-meta">
            <strong class="${category}">${category}</strong>
            <small title="Tick ${e.tick}">${day} · ${time}${personal ? '' : ' · ' + e.tick + 't'}</small>
          </div>
          <div>${message}</div>
        </div>`
      })
      .join('') || empty('No matching events yet.')
  )
}
export function detail(a: Agent, w: World, tab: string) {
  if (tab === 'History') return eventRows(a.recent, true)
  if (tab === 'Social') {
    const contacts = [...a.relations.values()].sort((a, b) => b.familiarity - a.familiarity)
    return (
      title('Partners') +
      ([...a.partners].map((id) => label(w, id)).join(' · ') || 'No current partners') +
      row('Recent victimization', pct(evidence(a.victimization, w.tick))) +
      title('Known individuals · ' + contacts.length) +
      (contacts
        .map(
          (l) =>
            '<div class="contact"><b>' +
            label(w, l.id) +
            '</b> ' +
            withNames(w, l.last) +
            '<div><small>' +
            (l.seen < 0
              ? 'Report from ' + label(w, l.source!)
              : 'Seen ' + ((w.tick - l.seen) / 10).toFixed(1) + 's ago') +
            ' · ' +
            l.conflicts +
            ' conflicts · ' +
            l.helped +
            ' positive · ' +
            l.refused +
            ' negative</small></div>' +
            row('Trust / affinity', pct(l.trust) + ' / ' + pct(l.affinity)) +
            row('Familiarity / fear', pct(l.familiarity) + ' / ' + pct(l.fear)) +
            (evidence(l.witnessed, w.tick) >= 0.01
              ? row('Attack risk · first-hand', pct(evidence(l.witnessed, w.tick)))
              : '') +
            (l.warning && evidence(l.warning, w.tick) >= 0.01
              ? row('Warning from ' + label(w, l.warning.source), pct(evidence(l.warning, w.tick)))
              : '') +
            '</div>',
        )
        .join('') || empty('No known individuals yet.'))
    )
  }
  if (tab === 'Decisions') {
    const bank = riverBank(w, a)
    const memory = a.memory.filter((m) => m.kind !== 'visited').reverse()
    return (
      title('Last evaluation · tick ' + a.lastDecision) +
      a.reason +
      '<p>Highest utility wins. Scores include risk, commitment and a small random bonus. Showing the best target for each action and resource.</p>' +
      a.choices
        .filter((p, i, all) => i === all.findIndex((q) => q.action === p.action && q.item === p.item))
        .map(
          (p, i) =>
            '<div class="choice ' +
            (i ? '' : 'active') +
            '">' +
            row(
              p.action + ' ' + (p.action.startsWith('Search') ? '' : (p.item ?? '')),
              p.score.toFixed(3),
            ) +
            '<small>' +
            withNames(w, p.why) +
            ' ' +
            target(w, { ...p, item: undefined }) +
            '</small><div><small>' +
            p.breakdown +
            '</small></div></div>',
        )
        .join('') +
      title('Known geography') +
      row('Riverbank', '(' + Math.round(bank.x) + ', ' + Math.round(bank.y) + ')') +
      title('Food areas · prospects') +
      (a.foodAreas
        .map((area) => ({ area, value: foodProspect(area, w.tick) }))
        .sort((a, b) => b.value - a.value)
        .map(({ area, value }) =>
          row(
            '(' +
              Math.round(area.x) +
              ', ' +
              Math.round(area.y) +
              ')' +
              (area.source ? ' via ' + label(w, area.source) : ''),
            pct(value),
          ),
        )
        .join('') || empty('No food areas learned yet.')) +
      title('Remembered places') +
      (memory
        .map((m) =>
          row(
            m.kind +
              ' (' +
              Math.round(m.x) +
              ', ' +
              Math.round(m.y) +
              ')' +
              (m.source ? ' via ' + label(w, m.source) : ''),
            pct(reliability(m, w.tick)),
          ),
        )
        .join('') || empty('No places remembered yet.'))
    )
  }
  return (
    row('Target', target(w, a.plan) || 'Self') +
    row('Partners', [...a.partners].map((id) => label(w, id)).join(', ') || 'None') +
    title('Condition') +
    bar('Health', a.health, '#68dfae') +
    bar('Food', a.food, '#ffb874') +
    bar('Hydration', a.water, '#6ecdfb') +
    bar('Energy', a.energy, '#ffde78') +
    bar('Fear', a.fear, '#bd9fff') +
    bar('Discomfort', a.discomfort, '#ff8d84') +
    title('Inventory') +
    row('Food', a.bag.food + ' / ' + w.config.capacity) +
    row('Water', a.bag.water + ' / ' + w.config.capacity) +
    title('Personality · change in points') +
    traits.map((t) => bar(t, a.traits[t], '#9cacf8', a.traits[t] - a.initial[t])).join('') +
    title('Attributes') +
    row('Strength', pct(a.strength)) +
    row('Combat experience', pct(a.experience)) +
    row('Combat wins', w.outcomes[a.id - 1].wins) +
    row('Kills', w.outcomes[a.id - 1].kills) +
    row('Base speed', a.speed.toFixed(1) + ' units/s') +
    row('Perception', Math.round(a.radius) + ' units')
  )
}

export type Sample = ReturnType<typeof sample>
function inventoryChart(data: Sample[], item: 'food' | 'water', population: number) {
  const bins = data.at(-1)!.distribution[item]
  const x = (i: number) => (300 * i) / (data.length - 1)
  const y = (n: number) => 80 - (80 * n) / population
  const color = (n: number) =>
    n === 0
      ? '#5a687d'
      : 'hsl(' + (item === 'food' ? 28 : 195) + ' 83% ' + (78 - (42 * n) / (bins.length - 1)) + '%)'
  const bottom = data.map(() => 0)
  const areas = bins.map((_, n) => {
    const from = bottom.map((v, i) => x(i) + ',' + y(v))
    const to = bottom.map((v, i) => {
      bottom[i] = v + data[i].distribution[item][n]
      return x(i) + ',' + y(bottom[i])
    })
    return '<polygon points="' + from.concat(to.reverse()).join(' ') + '" fill="' + color(n) + '"/>'
  })
  return (
    '<div class="inventory">' +
    row(item + ' units held', 'People') +
    '<svg viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="' +
    item +
    ' distribution over time">' +
    areas.join('') +
    '</svg>' +
    bins.map((count, n) => row('<i style="background:' + color(n) + '"></i>' + n, count)).join('') +
    '</div>'
  )
}
export function charts(w: World, history: Sample[]) {
  const latest = sample(w)
  const data = history.slice(-359).concat(latest)
  const g = groups(w)
  return (
    '<p>Tick ' +
    w.tick +
    ' · ' +
    (data[0].tick / 10).toFixed(1) +
    '–' +
    (w.tick / 10).toFixed(1) +
    ' simulation seconds · one sample every 2 seconds</p>' +
    '<div class="charts">' +
    Object.keys(latest.stats)
      .map((k, i) => {
        const percent = i === 3 || i === 4 || i >= 18
        const values = data.map((o) => o.stats[k])
        const max = percent ? 100 : Math.max(...values, 1)
        const points = values
          .map((n, j) => (200 * j) / (values.length - 1) + ',' + (40 - (38 * n) / max))
          .join(' ')
        const color = ['#73e5b3', '#ff9489', '#ffc375', '#99adff', '#63caff'][i % 5]
        return (
          '<div>' +
          row(k, Number(latest.stats[k].toFixed(1)) + (percent ? '%' : '')) +
          '<svg viewBox="0 0 200 44" preserveAspectRatio="none" role="img" aria-label="' +
          k +
          ' trend"><polygon points="0,44 ' +
          points +
          ' 200,44" fill="' +
          color +
          '19"/><polyline points="' +
          points +
          '" stroke="' +
          color +
          '" stroke-width="2" fill="none"/></svg>' +
          '<small>0 – ' +
          Number(max.toFixed(1)) +
          (percent ? '%' : '') +
          '</small></div>'
        )
      })
      .join('') +
    '</div>' +
    title('Current cooperative groups') +
    (g
      .map((ids, i) =>
        row('Group ' + (i + 1) + ' · ' + ids.length, ids.map((id) => label(w, id)).join(' ')),
      )
      .join('') || empty('No current groups.')) +
    title('Inventory distribution') +
    '<p>Each band counts living individuals holding that many units. The full height represents the initial population.</p><div class="inventories">' +
    inventoryChart(data, 'food', w.config.population) +
    inventoryChart(data, 'water', w.config.population) +
    '</div>'
  )
}

export const fields = {
  seed: ['World number', 0, 4294967295, 1],
  population: ['Initial population', 1, 150, 1],
  width: ['World width · height is 56%', 900, 3200, 10],
  maxPlants: ['Maximum food plants', 0, 300, 1],
  regrowth: ['New plants per second', 0, 10, 0.05],
  hunger: ['Food depletion per second', 0, 0.1, 0.001],
  thirst: ['Water depletion per second', 0, 0.1, 0.001],
  fatigue: ['Energy depletion per second', 0, 0.03, 0.001],
  capacity: ['Capacity per resource', 1, 12, 1],
  perception: ['Base perception radius', 45, 600, 5],
  damage: ['Combat damage', 0.01, 1, 0.01],
  combatNoise: ['Combat randomness', 0, 0.5, 0.01],
  learning: ['Personality change multiplier', 0, 5, 0.1],
  punishment: ['Expulsion discomfort', 0, 1, 0.01],
  expulsion: ['Expulsion distance beyond boundary', 10, 120, 1],
  decisionTicks: ['Decision interval · ticks', 1, 50, 1],
} as const
export function settings(w: World) {
  return (
    '<p>Restart with the same settings to keep the same people and resources. Their choices and outcomes can change each time. Choose <strong>Shuffle world</strong> for a different starting point.</p><form id="config">' +
    (Object.keys(fields) as (keyof typeof fields)[])
      .map((k) => {
        const [name, min, max, step] = fields[k]
        return (
          '<label>' +
          name +
          '<input type="number" required name="' +
          k +
          '" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          w.config[k] +
          '"></label>'
        )
      })
      .join('') +
    '</form>'
  )
}
