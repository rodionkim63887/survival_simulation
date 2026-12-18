import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld } from '../src/sim/world.ts'
import { step } from '../src/sim/engine.ts'
import { rosterRows } from '../src/view/roster.ts'

test('living list gives an inspectable row with the current health and activity of each survivor', () => {
  const w = createWorld({ population: 2 })
  const [a, b] = w.agents
  a.health = 0.56
  a.plan.action = 'Rest'
  const html = rosterRows(w, 'Living')
  assert.match(html, /data-person="1"/)
  assert.ok(html.includes(a.name) && html.includes(b.name))
  assert.ok(html.includes('56%') && html.includes('Rest'))
  assert.match(rosterRows(w, 'Dead'), /No deaths/)
})

test('dead list keeps names and causes after removal, independent of log messages and filters', () => {
  const w = createWorld({ population: 3 })
  const [a, b, c] = w.agents
  a.food = 0
  a.health = 0.0001
  b.water = 0
  b.health = 0.0001
  step(w)
  for (const e of w.events) e.text = 'Changed event wording'
  const dead = rosterRows(w, 'Dead')
  assert.ok(dead.includes(a.name) && dead.includes(b.name) && !dead.includes(c.name))
  assert.match(dead, /Starvation/)
  assert.match(dead, /Dehydration/)
  assert.doesNotMatch(dead, /Changed event wording|Current action|Health|data-person/)
  const living = rosterRows(w, 'Living')
  assert.ok(!living.includes(a.name) && !living.includes(b.name) && living.includes(c.name))
  c.cause = 'Injury'
  c.health = 0
  step(w)
  assert.match(rosterRows(w, 'Dead'), /Injury/)
  assert.match(rosterRows(w, 'Living'), /No living characters/)
  assert.match(rosterRows(createWorld(), 'Dead'), /No deaths/)
})
