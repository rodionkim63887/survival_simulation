import { type World, type Event, DT, tag } from '../sim/model.ts'
import { clock } from './details.ts'

export function filterEvents(events: Event[], category: string, term: string) {
  const query = term.trim().toLowerCase()
  if (!category && !query) return events
  return events.filter(
    (e) => (!category || e.category === category) && e.text.toLowerCase().includes(query),
  )
}

// Comment lines contain run metadata. The remaining table is tab-separated
// so a saved text file can also be imported into a spreadsheet or script.
export function eventLogText(w: World, events: Event[], category = '', term = '') {
  const lines = [
    '# Battle royale event log',
    '# Starting world: ' +
      w.config.seed +
      ' | Fresh randomness each run | End tick: ' +
      w.tick +
      ' | Events: ' +
      events.length +
      ' of ' +
      w.events.length,
    '# Settings: ' + JSON.stringify(w.config),
    '# Filters: ' + JSON.stringify({ category, search: term }),
    '# Roster: ' + JSON.stringify(w.roster),
    'tick\tseconds\tday\ttime\tcategory\tparticipant_ids\tnames\tsexes\tevent',
  ]
  for (const event of events) {
    const { day, time } = clock(event.tick)
    const participants = event.ids.map((id) => w.roster[id - 1])
    lines.push(
      [
        event.tick,
        (event.tick * DT).toFixed(1),
        day,
        time,
        event.category,
        event.ids.map(tag).join(','),
        participants.map((a) => a.name).join(','),
        participants.map((a) => a.sex).join(','),
        event.text.replace(/[\r\n\t]+/g, ' '),
      ].join('\t'),
    )
  }
  return lines.join('\n') + '\n'
}
