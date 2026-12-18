import { type World, tag } from '../sim/model.ts'

export type Roster = 'Living' | 'Dead'

export function rosterRows(w: World, list: Roster) {
  const identity = (id: number) => `
    <span class="identity">
      <canvas data-avatar="${id}" width="120" height="104" aria-hidden="true"></canvas>
      <span>${w.roster[id - 1].name} <small>${tag(id)}</small></span>
    </span>`

  if (list === 'Dead') {
    const deaths = w.events.filter((event) => event.category === 'Death').reverse()
    if (!deaths.length) return '<p>No deaths have occurred in this run.</p>'
    return `
      <div class="roster-row columns"><span>Character</span><span>Cause of death</span></div>
      ${deaths
        .map(
          ({ ids, cause }) => `
        <div class="roster-row">${identity(ids[0])}<span>${cause}</span></div>`,
        )
        .join('')}`
  }

  if (!w.agents.length) return '<p>No living characters remain.</p>'
  return `
    <div class="roster-row columns"><span>Character</span><span>Health</span><span>Current action</span></div>
    ${w.agents
      .map(
        (a) => `
      <button class="roster-row" data-person="${a.id}" title="Inspect ${a.name}">
        ${identity(a.id)}
        <span class="vital ${a.health < 0.3 ? 'low' : a.health < 0.65 ? 'fair' : ''}">${Math.max(1, Math.round(100 * a.health))}%</span>
        <span class="activity">${a.plan.action}</span>
      </button>`,
      )
      .join('')}`
}
