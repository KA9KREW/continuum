import { describe, expect, it } from "vitest"
import { raceById } from "../src/sim/content/races"
import { stepColony } from "../src/sim/colony/economy"
import type { ColonyEconomy } from "../src/sim/domain"

function colony(partial: Partial<ColonyEconomy> = {}): ColonyEconomy {
  return {
    id: "home",
    bodyId: "home",
    systemId: "home-system",
    ownerId: "player",
    population: 4,
    maxPopulation: 8,
    allocation: { food: 0, industry: 1, research: 0 },
    stockpile: { food: 0, industry: 0, research: 0 },
    pollution: 0,
    morale: 1,
    buildings: [],
    queue: [],
    treasury: 0,
    ...partial
  }
}

const site = { kind: "barren" as const, minerals: 70, habitability: 20, radius: 3 }

describe("colony economy", () => {
  it("normalizes allocations, feeds the queue from industry, and does not starve lithovores", () => {
    const queued = colony({
      allocation: { food: 2, industry: 0, research: 0 },
      stockpile: { food: 0, industry: 20, research: 0 },
      queue: [{ id: "job", kind: "building", targetId: "housing", cost: 20, spent: 0, duration: 30, elapsed: 0 }]
    })
    const ticked = stepColony(queued, raceById("human")!, { ...site, kind: "terran", habitability: 80 }, 1)
    expect(ticked.colony.allocation).toEqual({ food: 1, industry: 0, research: 0 })
    expect(queued.allocation.food).toBe(2)
    expect(ticked.completed).toHaveLength(1)
    expect(ticked.colony.queue).toHaveLength(0)
    expect(ticked.colony.buildings[0]?.id).toBe("housing")

    const rock = colony({ allocation: { food: 0, industry: 0, research: 0 }, population: 4 })
    const later = stepColony(rock, raceById("silicoid")!, site, 600)
    expect(later.colony.population).toBeGreaterThanOrEqual(4)
  })
})
