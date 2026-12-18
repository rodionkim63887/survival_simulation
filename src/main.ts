import { filterEvents, eventLogText } from './view/log.ts'
import { rosterRows, type Roster } from './view/roster.ts'
import { survivalView } from './view/survival.ts'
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
  ChevronRight,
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
import { type Agent, type Config, DT, defaults, scarcity, label } from './sim/model.ts'
import { createWorld } from './sim/world.ts'
import { initialize, step } from './sim/engine.ts'
import { sample, groups } from './sim/stats.ts'
import { preview } from './view/characters/preview.ts'
import { modelFor } from './view/characters/motion.ts'
import { loadCast, artFor } from './view/characters/atlas.ts'
import { drawPortrait } from './view/portrait.ts'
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
  right: ChevronRight,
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
  aside = $('aside'),
  portrait = $<HTMLCanvasElement>('#portrait').getContext('2d')!,
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let w = initialize(createWorld()),
  history = [sample(w)]
let lastChart = 0
let showSurvival = false
function renderStatistics() {
  $('#content').innerHTML = showSurvival ? survivalView(w) : charts(w, history)
  lastChart = performance.now()
}
let running = false,
  speed = 1,
  last = performance.now(),
  lag = 0,
  tab = 'Overview',
  modal = '',
  resume = false
view.set(w)
loadCast()
  .then(() => {
    refresh()
    if (modal === 'Living' || modal === 'Dead') showRoster(modal, $('#content'))
  })
  .catch((error) => console.error('Unable to load character sheets', error))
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
  const braids = view.braids.get(a.id)
  drawPortrait(portrait, a, w.tick, reducedMotion.matches, view.colors.get(a.id), braids)
  $<HTMLButtonElement>('#previewModel').disabled = !artFor(modelFor(a), braids)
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
    view.leftInspector = view.screen(a).x > Math.max(view.camera.w - 385, view.camera.w / 2)
    aside.classList.toggle('left', view.leftInspector)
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
  if (view.follow && view.camera.zoom < 2) view.magnify(2 / view.camera.zoom)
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
    renderStatistics()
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
  view.afterStep()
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
click('#zoom', () => view.reset())
click('#fit', () => view.reset(true))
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
  if (k === 'Names') {
    label.insertAdjacentHTML(
      'afterend',
      '<small class="temper"><span>Peaceful</span><span>Aggressive</span></small>',
    )
  }
}
click('#layers', () => {
  $('#options').hidden = !$('#options').hidden
})
document.addEventListener('pointerdown', (e) => {
  if (!(e.target as Element).closest('#options,#layers')) $('#options').hidden = true
})
let category = '',
  term = ''
try {
  category = localStorage.getItem('kinfield.eventCategory') ?? ''
  term = localStorage.getItem('kinfield.eventSearch') ?? ''
} catch {
  // The filters still work in memory if browser storage is disabled.
}
function log() {
  $('#clearLog').hidden = !category && !term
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
      'battle-royale-' +
      w.config.seed +
      '-tick-' +
      w.tick +
      (category || term ? '-filtered' : '') +
      '.txt'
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
  if (category === 'Death' && !term && !events.length) {
    content.innerHTML = '<p>No deaths have occurred in this run.</p>'
  } else append()
}
function showRoster(list: Roster, content: HTMLElement) {
  dialog.dataset.roster = list
  const count = list === 'Living' ? w.agents.length : w.roster.length - w.agents.length
  $('dialog h2').textContent = list + ' characters · ' + count
  content.innerHTML = rosterRows(w, list)
  for (const avatar of content.querySelectorAll<HTMLCanvasElement>('[data-avatar]')) {
    const image = view.sprite(Number(avatar.dataset.avatar))
    const ctx = avatar.getContext('2d')!
    if (image.width === 18) ctx.drawImage(image, 24, 10, 72, 84)
    else ctx.drawImage(image, 0, 0, avatar.width, avatar.height)
  }
  for (const row of content.querySelectorAll<HTMLButtonElement>('[data-person]')) {
    row.querySelector('.activity')!.append(createElement(ChevronRight))
    row.onclick = () => {
      const a = w.agents.find((agent) => agent.id === Number(row.dataset.person))
      if (!a) return
      dialog.close()
      select(a)
      $('#follow').click()
    }
  }
}
let stopPreview: (() => void) | undefined
function open(name: 'Settings' | 'Statistics' | 'Event log' | 'Character' | Roster) {
  modal = name
  resume = running
  if (name !== 'Statistics') run(false)
  $('dialog h2').textContent = name
  const footer = $('footer'),
    filter = $('#filter'),
    content = $('#content')
  footer.hidden = true
  delete dialog.dataset.roster
  filter.oninput = null
  filter.innerHTML = ''
  dialog.toggleAttribute('data-character', name === 'Character')
  if (name === 'Character') {
    const a = w.agents.find((p) => p.id === view.selected)!
    $('dialog h2').textContent = label(w, a.id)
    stopPreview = preview(
      content,
      a,
      (pose) => view.sprite(a.id, pose),
      reducedMotion.matches,
      view.braids.get(a.id),
      (style) => {
        view.braids.set(a.id, style)
        inspect()
        view.draw()
      },
    )
  } else if (name === 'Living' || name === 'Dead') {
    showRoster(name, content)
  } else if (name === 'Statistics') {
    filter.innerHTML =
      '<button id="trends">Trends</button><button id="survival">Survival &amp; combat</button><button id="live"></button>'
    const chooseStats = (survival: boolean) => {
      showSurvival = survival
      $('#trends').setAttribute('aria-pressed', String(!survival))
      $('#survival').setAttribute('aria-pressed', String(survival))
      renderStatistics()
      content.scrollTop = 0
    }
    click('#trends', () => chooseStats(false))
    click('#survival', () => chooseStats(true))
    chooseStats(showSurvival)
    const live = $<HTMLButtonElement>('#live')
    const update = () => {
      live.disabled = !w.agents.length
      live.textContent = live.disabled ? 'Ended' : running ? 'Pause' : w.tick ? 'Resume' : 'Start'
    }
    update()
    live.onclick = () => {
      run(!running)
      update()
      renderStatistics()
    }
  } else if (name === 'Event log') {
    filter.innerHTML =
      '<select aria-label="Event type"><option value="">All events</option>' +
      ['World', 'Social', 'Sharing', 'Combat', 'Theft', 'Violation', 'Learning', 'Death']
        .map((c) => '<option>' + c + '</option>')
        .join('') +
      '</select><input type="search" id="search" placeholder="Search by name, #ID or event" aria-label="Search events"><button id="clearLog">Clear</button>'
    footer.hidden = false
    footer.innerHTML =
      '<small id="matches" aria-live="polite"></small><button class="primary" id="download">Download TXT</button>'
    $('#download').prepend(createElement(Download))
    const type = $<HTMLSelectElement>('#filter select')
    const search = $<HTMLInputElement>('#search')
    type.value = category
    if (type.selectedIndex < 0) type.value = category = ''
    search.value = term
    const updateLog = () => {
      category = type.value
      term = search.value.trim()
      try {
        localStorage.setItem('kinfield.eventCategory', category)
        localStorage.setItem('kinfield.eventSearch', term)
      } catch {
        // Keep the in-memory selection when storage is unavailable.
      }
      log()
    }
    click('#clearLog', () => {
      type.value = search.value = ''
      updateLog()
    })
    filter.oninput = updateLog
    log()
  } else {
    content.innerHTML = settings(w)
    footer.hidden = false
    footer.innerHTML =
      '<button id="defaults">Defaults</button><button id="scarcity" title="30 plants, 0.3 new plants per second, 2 slots per resource">Scarcity</button><button id="randomize">Random seed</button><button class="primary" type="submit" form="config">Apply & restart</button>'
    const form = $<HTMLFormElement>('form')
    click('#defaults', () => Object.entries(defaults).forEach(([k, v]) => (form[k].value = v)))
    click('#scarcity', () => Object.entries(scarcity).forEach(([k, v]) => (form[k].value = v)))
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
click('#previewModel', () => open('Character'))
click('#statistics', () => open('Statistics'))
click('#events', () => open('Event log'))
click('#living', () => open('Living'))
click('#dead', () => open('Dead'))
click('#settings', () => open('Settings'))
click('#seed', () => {
  open('Settings')
  $<HTMLInputElement>('[name=seed]').select()
})
click('#world', () => {
  select()
  view.reset(true)
})
click('dialog .close', () => dialog.close())
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
dialog.onclose = () => {
  stopPreview?.()
  stopPreview = undefined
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
