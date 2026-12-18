import { type World, label } from '../sim/model.ts'
import { survivalStats } from '../sim/stats.ts'

const percent = (value: number | null) => (value === null ? '—' : Number((value * 100).toFixed(1)) + '%')

function comparison(name: string, value: number | null, text = percent(value)) {
  return `<div class="comparison">
    <div class="row"><span>${name}</span><b>${text}</b></div>
    <div class="track"><div style="width:${100 * (value ?? 0)}%"></div></div>
  </div>`
}

function survivalRate(name: string, group: { alive: number; total: number }) {
  const rate = group.total ? group.alive / group.total : null
  return comparison(name, rate, group.total ? `${group.alive}/${group.total} · ${percent(rate)}` : '—')
}

export function survivalView(w: World) {
  const { characters, deaths, aggression, cooperative, independent } = survivalStats(w)
  const fatalities = deaths.Aggressor + deaths.Defender
  const rows = characters
    .sort((a, b) => b.kills - a.kills || b.wins - a.wins || a.id - b.id)
    .map(
      (p) => `<tr>
      <th scope="row">${label(w, p.id)}</th>
      <td class="${p.death ? 'red' : 'alive'}">${p.death ? 'Dead · ' + (p.fatalRole ?? p.death.cause) : 'Living'}</td>
      <td>${percent(p.partnered)}</td>
      <td>${percent(p.aggression)}</td>
      <td>${p.wins}</td>
      <td>${p.kills}</td>
    </tr>`,
    )
    .join('')
  return `<div class="comparisons">
    <section>
      <h3>Combat deaths</h3>
      ${comparison('Aggressors', deaths.Aggressor / (fatalities || 1), String(deaths.Aggressor))}
      ${comparison('Defenders', deaths.Defender / (fatalities || 1), String(deaths.Defender))}
      <small>Roles follow the initial attack, even during a counterattack.</small>
    </section>
    <section>
      <h3>Average aggression</h3>
      ${comparison('Living', aggression.living)}
      ${comparison('Dead', aggression.dead)}
      <small>Current aggression for survivors and final aggression for those who died.</small>
    </section>
    <section>
      <h3>Survival rate</h3>
      ${survivalRate('Cooperative', cooperative)}
      ${survivalRate('Independent', independent)}
      <small>Cooperative characters spent at least half their lifetime with a partner.</small>
    </section>
  </div>
  <h3>Combat records · ${w.agents.length} of ${characters.length} living</h3>
  <p>Each fight or counterattack awards one win. A kill means the opponent died from that exchange.</p>
  <table class="records" aria-label="Character combat records">
    <thead><tr><th>Character</th><th>Status</th><th>Partnered</th><th>Aggression</th><th>Wins</th><th>Kills</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`
}
