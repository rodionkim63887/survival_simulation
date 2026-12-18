import { type Agent, type FoodArea, type Point, dist, pos } from './model.ts'

export const areaRadius = 150
// A recent empty check discounts a patch until there has been time for regrowth.
// Its longer-lived value comes only from personally sighted plants or reports.
export const richness = (area: FoodArea, tick: number) =>
  area.richness * Math.exp((area.tick - tick) / 5000)
export function foodProspect(area: FoodArea, tick: number) {
  const recovery = area.checked === undefined ? 1 : 1 - Math.exp((area.checked - tick) / 360)
  return richness(area, tick) * recovery
}

function addArea(a: Agent, area: FoodArea, tick: number) {
  a.foodAreas.push(area)
  if (a.foodAreas.length > 32) {
    a.foodAreas.sort((x, y) => richness(y, tick) - richness(x, tick))
    a.foodAreas.pop()
  }
}

// Called once for each new direct sighting, never just for standing by a plant.
export function discoverFood(a: Agent, p: Point, tick: number) {
  const area = a.foodAreas.find((m) => dist(m, p) < areaRadius)
  if (!area) return addArea(a, { ...pos(p), richness: 0.32, tick }, tick)
  const previous = richness(area, tick)
  area.richness = previous + 0.32 * (1 - previous)
  area.tick = tick
  area.source = undefined
  area.checked = undefined
}

export function checkAreas(a: Agent, plants: Point[], tick: number) {
  a.foodAreas = a.foodAreas.filter((m) => richness(m, tick) > 0.055)
  for (const area of a.foodAreas) {
    if (dist(a, area) > a.radius * 0.65 || plants.some((p) => dist(area, p) < areaRadius)) continue
    // A return to an empty area is evidence against it. Repeated decisions
    // while standing there should not count as multiple unsuccessful trips.
    if (area.checked !== undefined && tick - area.checked > 100) {
      area.richness = richness(area, tick) * 0.58
      area.tick = tick
    }
    area.checked = tick
  }
}

export function reportArea(from: Agent, to: Agent, weight: number, tick: number) {
  let best: FoodArea | undefined
  let value = 0.09
  for (const area of from.foodAreas) {
    const score = weight * richness(area, tick)
    if (score <= value || area.source !== undefined) continue
    if (to.foodAreas.some((m) => dist(m, area) < areaRadius)) continue
    best = area
    value = score
  }
  if (!best) return false
  addArea(to, { ...pos(best), richness: value, tick, checked: best.checked, source: from.id }, tick)
  return true
}
