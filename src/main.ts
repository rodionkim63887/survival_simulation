import { filterEvents, eventLogText } from './view/log.ts'
import '@fontsource-variable/nunito-sans'
import '@fontsource-variable/space-grotesk'
import './style.css'
import {
  createElement,
  Map as MapIcon,
  ChartNoAxesCombined,
  ScrollText,
  Dices,
  Download,
  Settings2,
  Sun,
  ChevronUp,
  ChevronDown,
  UsersRound,
  Skull,
  Apple,
  Network,
  Layers,
  Maximize,
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Plus,
  Minus,
  Scan,
  Crosshair,
  X,
  Trees,
  ShieldCheck,
  Waves,
} from 'lucide'
import { type Agent, type Config, DT, defaults, label } from './sim/model.ts'
import { createWorld } from './sim/world.ts'
import { initialize, step } from './sim/engine.ts'
import { sample, groups } from './sim/stats.ts'
import { MapView, overlays } from './view/map.ts'
import { clock, detail, charts, eventRows, settings } from './view/details.ts'

const icons = {
  map: MapIcon,
  chart: ChartNoAxesCombined,
  list: ScrollText,
  dice: Dices,
  settings: Settings2,
  sun: Sun,
  up: ChevronUp,
  down: ChevronDown,
  users: UsersRound,
  skull: Skull,
  apple: Apple,
  group: Network,
  layers: Layers,
  expand: Maximize,
  play: Play,
  step: StepForward,
  restart: RotateCcw,
  plus: Plus,
  minus: Minus,
  fit: Scan,
  focus: Crosshair,
  close: X,
  trees: Trees,
  shield: ShieldCheck,
  waves: Waves,
}
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector)
const click = (selector: string, f: () => void) => ($(selector).onclick = f)
all('[data-i]').forEach((el) => el.replaceWith(createElement(icons[el.dataset.i as keyof typeof icons])))
const view = new MapView(),
  dialog = $<HTMLDialogElement>('dialog'),
  aside = $('aside')
let w = initialize(createWorld()),
  history = [sample(w)]
let lastChart = 0
let running = false,
  speed = 1,
  last = performance.now(),
  lag = 0,
  tab = 'Overview',
  modal = '',
  resume = false
view.set(w)
function run(on: boolean) {
  running = on && w.agents.length > 0
  last = performance.now()
  if (!running) {
    view.alpha = 1
    view.draw()
  }
  $('#play').replaceChildren(
    createElement(running ? Pause : Play),
    running ? 'Pause' : w.tick ? 'Resume' : 'Start',
  )
  $('#play').classList.toggle('running', running)
}
function inspect() {
  const a = w.agents.find((p) => p.id === view.selected)
  if (!a) {
    aside.hidden = true
    view.follow = false
    view.selected = undefined
    return
  }
  $('aside h2').textContent = label(w, a.id)
  $('aside small').textContent = a.sex + ' · ' + a.plan.action
  $('#follow').classList.toggle('active', view.follow)
  $('#details').innerHTML = detail(a, w, tab)
}
function select(a?: Agent) {
  view.selected = a?.id
  view.follow = false
  aside.hidden = !a
  if (a) {
    view.leftInspector = view.screen(a).x > Math.max(view.w - 385, view.w / 2)
    aside.classList.toggle('left', view.leftInspector)
    const portrait = view.sprite(a.id).cloneNode() as HTMLCanvasElement
    portrait.getContext('2d')!.drawImage(view.sprite(a.id), 0, 0)
    $('#portrait').replaceChildren(portrait)
    $('#options').hidden = true
    $('#details').scrollTop = 0
    inspect()
  }
  view.draw()
}
view.onPick = select
click('aside .close', () => select())
click('#follow', () => {
  view.follow = !view.follow
  if (view.follow && view.zoom < 2) view.zoom = 2
  view.draw()
  inspect()
})
all('#tabs button').forEach(
  (b) =>
    (b.onclick = () => {
      $('#tabs .active').classList.remove('active')
      b.classList.add('active')
      tab = b.innerText
      inspect()
      $('#details').scrollTop = 0
    }),
)
function refresh() {
  const { day, time } = clock(w.tick)
  $('#day strong').textContent = day
  $('time').textContent = time
  const stats = [
    w.agents.length,
    w.config.population - w.agents.length,
    w.plants.length,
    groups(w).length,
  ]
  all('#totals b').forEach((el, i) => (el.textContent = String(stats[i])))
  $('#seed b').textContent = String(w.config.seed)
  if (view.selected) inspect()
  view.draw()
  if (modal === 'Statistics' && (performance.now() - lastChart > 300 || !w.agents.length)) {
    $('#content').innerHTML = charts(w, history)
    lastChart = performance.now()
  }
  if (!w.agents.length) {
    run(false)
    if (modal === 'Statistics') $('#live').textContent = 'Ended'
  }
}
function restart(config: Config) {
  run(false)
  lag = 0
  w = initialize(createWorld(config))
  history = [sample(w)]
  view.set(w)
  select()
  refresh()
  run(false)
}
function tick() {
  view.beforeStep()
  step(w)
  if (w.tick % 20 === 0) {
    history.push(sample(w))
    if (history.length > 360) history.shift()
  }
}
function frame(now: number) {
  if (running) {
    lag += Math.min(0.5, Math.max(0, (now - last) * 0.001)) * speed
    let changed = false
    while (lag >= DT && w.agents.length) {
      tick()
      lag -= DT
      changed = true
    }
    view.alpha = lag / DT
    if (changed) refresh()
    else if (!modal) view.draw()
  }
  last = now
  requestAnimationFrame(frame)
}
click('#play', () => run(!running))
click('#step', () => {
  run(false)
  lag = 0
  if (w.agents.length) tick()
  refresh()
  run(false)
})
click('#restart', () => restart(w.config))
all('#speed button').forEach(
  (b) =>
    (b.onclick = () => {
      $('#speed .active').classList.remove('active')
      b.classList.add('active')
      speed = parseInt(b.innerText)
    }),
)
click('#day', () => {
  $('#totals').hidden = !$('#totals').hidden
  $('#day').setAttribute('aria-expanded', String(!$('#totals').hidden))
})
click('#plus', () => view.magnify(1.25))
click('#minus', () => view.magnify(0.8))
click('#zoom', () => view.fit())
click('#fit', () => view.fit())
click('#expand', async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
})
for (const k of Object.keys(overlays) as (keyof typeof overlays)[]) {
  const label = document.createElement('label'),
    input = document.createElement('input')
  input.type = 'checkbox'
  input.checked = overlays[k]
  input.onchange = () => {
    overlays[k] = input.checked
    view.draw()
  }
  label.append(input, k)
  $('#options').append(label)
}
click('#layers', () => {
  $('#options').hidden = !$('#options').hidden
})
document.addEventListener('pointerdown', (e) => {
  if (!(e.target as Element).closest('#options,#layers')) $('#options').hidden = true
})
function log() {
  const category = $<HTMLSelectElement>('#filter select').value
  const term = $<HTMLInputElement>('#search').value.trim()
  const events = filterEvents(w.events, category, term)
  const button = $<HTMLButtonElement>('#download')
  button.disabled = events.length === 0
  button.title = 'Save ' + events.length + ' matching events in chronological order'
  $('#matches').textContent =
    events.length.toLocaleString() + ' of ' + w.events.length.toLocaleString() + ' events'
  button.onclick = () => {
    const text = eventLogText(w, events, category, term)
    const link = document.createElement('a')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    link.download =
      'kinfield-' + w.config.seed + '-tick-' + w.tick + (category || term ? '-filtered' : '') + '.txt'
    link.href = url
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  const content = $('#content')
  content.replaceChildren()
  content.scrollTop = 0
  let end = events.length
  const more = document.createElement('button')
  more.textContent = 'Show older events'
  function append() {
    const start = Math.max(0, end - 250)
    more.remove()
    content.insertAdjacentHTML('beforeend', eventRows(events.slice(start, end).reverse()))
    end = start
    if (end) content.append(more)
  }
  more.onclick = append
  append()
}
function open(name: string) {
  modal = name
  resume = running
  if (name !== 'Statistics') run(false)
  $('dialog h2').textContent = name
  const footer = $('footer'),
    filter = $('#filter'),
    content = $('#content')
  footer.hidden = true
  filter.innerHTML = ''
  if (name === 'Statistics') {
    content.innerHTML = charts(w, history)
    filter.innerHTML = '<button id="live"></button><small>Simulation playback</small>'
    const live = $('#live')
    const update = () => {
      live.textContent = running ? 'Pause' : w.tick ? 'Resume' : 'Start'
    }
    update()
    live.onclick = () => {
      run(!running)
      update()
      content.innerHTML = charts(w, history)
    }
  } else if (name === 'Event log') {
    filter.innerHTML =
      '<select aria-label="Event type"><option value="">All events</option>' +
      ['World', 'Social', 'Sharing', 'Combat', 'Theft', 'Violation', 'Learning', 'Death']
        .map((c) => '<option>' + c + '</option>')
        .join('') +
      '</select><input id="search" placeholder="Search by name, #ID or event" aria-label="Search events">'
    footer.hidden = false
    footer.innerHTML =
      '<small id="matches" aria-live="polite"></small><button class="primary" id="download">Download TXT</button>'
    $('#download').prepend(createElement(Download))
    filter.oninput = log
    log()
  } else {
    content.innerHTML = settings(w)
    footer.hidden = false
    footer.innerHTML =
      '<button id="defaults">Defaults</button><button id="randomize">Random seed</button><button class="primary" type="submit" form="config">Apply & restart</button>'
    const form = $<HTMLFormElement>('form')
    click('#defaults', () => Object.entries(defaults).forEach(([k, v]) => (form[k].value = v)))
    click('#randomize', () => (form.seed.value = crypto.getRandomValues(new Uint32Array(1))[0]))
    form.onsubmit = (e) => {
      e.preventDefault()
      const config = Object.fromEntries(
        Array.from(new FormData(form), ([k, v]) => [k, Number(v)]),
      ) as Config
      resume = false
      dialog.close()
      restart(config)
    }
  }
  dialog.showModal()
  content.scrollTop = 0
}
click('#statistics', () => open('Statistics'))
click('#events', () => open('Event log'))
click('#settings', () => open('Settings'))
click('#seed', () => {
  open('Settings')
  $<HTMLInputElement>('[name=seed]').select()
})
click('#world', () => {
  select()
  view.fit()
})
click('dialog .close', () => dialog.close())
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
dialog.onclose = () => {
  if (modal !== 'Statistics') run(resume)
  modal = ''
}
document.onkeydown = (e) => {
  if (modal || e.repeat) return
  if (e.key === 'Escape') {
    select()
    $('#options').hidden = true
  }
  if (e.code === 'Space') {
    e.preventDefault()
    $('#play').click()
  }
  if (e.key === '.') $('#step').click()
}
refresh()
requestAnimationFrame(frame)
