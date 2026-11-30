import type { ColonyEconomy, ColonySite, ProductionJob, RaceProfile } from "../domain"
import { buildingById } from "../content/buildings"
import { clamp } from "../math"

export interface ColonyTick {
  colony: ColonyEconomy
  output: { food: number; industry: number; research: number; money: number }
  completed: ProductionJob[]
}

export function normalizeAllocation(allocation: ColonyEconomy["allocation"]): ColonyEconomy["allocation"] {
  const sum = allocation.food + allocation.industry + allocation.research
  if (sum <= 0) return { food: 1 / 3, industry: 1 / 3, research: 1 / 3 }
  return { food: allocation.food / sum, industry: allocation.industry / sum, research: allocation.research / sum }
}

function buildingMods(buildings: ColonyEconomy["buildings"]) {
  const totals = { food: 0, industry: 0, research: 0, pollution: 0, morale: 0, defense: 0, housing: 0, growth: 0, mineral: 0 }
  for (const owned of buildings) {
    const def = buildingById(owned.id)
    if (!def) continue
    totals.food += def.food * owned.count
    totals.industry += def.industry * owned.count
    totals.research += def.research * owned.count
    totals.pollution += def.pollution * owned.count
    totals.morale += def.morale * owned.count
    totals.defense += def.defense * owned.count
    totals.housing += def.housing * owned.count
    totals.growth += def.growth * owned.count
    totals.mineral += def.mineral * owned.count
  }
  return totals
}

export function stepColony(colony: ColonyEconomy, race: RaceProfile, site: ColonySite, dtSeconds: number): ColonyTick {
  const dt = Math.max(0, dtSeconds)
  const mods = buildingMods(colony.buildings)
  const next: ColonyEconomy = {
    ...colony,
    allocation: normalizeAllocation(colony.allocation),
    stockpile: { ...colony.stockpile },
    buildings: colony.buildings.map((entry) => ({ ...entry })),
    queue: colony.queue.map((job) => ({ ...job }))
  }
  const habitability = race.tolerant ? clamp(site.habitability / 40, 0.5, 1.6) : clamp(site.habitability / 70, 0.15, 1.6)
  const aquatic = race.aquatic && (site.kind === "ocean" || site.kind === "swamp") ? 1.25 : 1
  const mineralFactor = clamp(0.35 + site.minerals / 120, 0.25, 1.8) + mods.mineral
  const morale = race.unity ? 1 : clamp(0.55 + site.habitability / 200 - next.pollution / 200 + mods.morale, 0.25, 1.25)
  const pollutionFactor = clamp(1 - next.pollution / 100, 0.4, 1)
  const minutes = dt / 60
  const foodPerMin = next.population * next.allocation.food * race.farming * (1 + mods.food) * habitability * aquatic
  const eatenPerMin = race.lithovore ? 0 : next.population * 0.45 * (race.cybernetic ? 0.5 : 1)
  const industryPerMin = next.population * next.allocation.industry * race.industry * mineralFactor * (1 + mods.industry) * pollutionFactor * morale
  const researchPerMin = next.population * next.allocation.research * race.research * (1 + mods.research) * (race.artifacts ? 1.25 : 1) * morale
  const foodNet = (foodPerMin - eatenPerMin) * minutes
  const industryGain = industryPerMin * minutes
  const researchGain = researchPerMin * minutes
  next.stockpile.food += foodNet
  next.stockpile.industry += industryGain
  next.stockpile.research += researchGain
  next.pollution = clamp(next.pollution + (industryPerMin * 0.03 + mods.pollution) * minutes, 0, 100)
  next.morale = morale
  next.maxPopulation = Math.max(1, site.radius * 2 * (site.habitability / 50) * (1 + mods.housing) * (race.lowG ? 0.75 : 1) * aquatic)
  if (race.lithovore || foodNet >= 0 || next.stockpile.food > 0) {
    if (next.population < next.maxPopulation) {
      next.population += next.population * 0.04 * race.growth * (1 + mods.growth) * minutes
    }
  } else {
    next.population = Math.max(0.2, next.population * (1 - 0.02 * minutes))
    next.stockpile.food = 0
  }
  if (!race.lithovore && next.stockpile.food < 0) next.stockpile.food = 0
  const money = next.population * 0.2 * race.money * morale * minutes
  next.treasury += money

  const completed: ProductionJob[] = []
  while (next.queue.length > 0) {
    const job = next.queue[0]!
    const remaining = job.cost - job.spent
    if (next.stockpile.industry < remaining) break
    next.stockpile.industry -= remaining
    job.spent = job.cost
    job.elapsed += dt
    next.queue.shift()
    completed.push(job)
    if (job.kind === "building") {
      const def = buildingById(job.targetId)
      if (!def) continue
      const have = next.buildings.find((entry) => entry.id === def.id)
      if (!have) next.buildings.push({ id: def.id, count: 1 })
      else if (have.count < def.limit) have.count += 1
    }
  }

  return {
    colony: next,
    output: { food: foodNet, industry: industryGain, research: researchGain, money },
    completed
  }
}

/** Drop the head job. Progress on that job goes with it. The stockpile stays. */
export function cancelHeadJob(colony: ColonyEconomy): void {
  colony.queue.shift()
}
