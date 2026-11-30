import { describe, expect, it } from "vitest"
import { runProduction } from "../src/sim/away"
import { yardEmpire } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("cpu yard", () => {
  it("advances one warlord colony on the clock and leaves another empire's colony still", () => {
    const state = createUniverse("cpu-yard", "Ada", false)
    const yard = yardEmpire(state.empires)!
    const other = state.empires.find((empire) => !empire.isPlayer && empire.id !== yard.id)!
    const yardBefore = yard.colonies[0]!
    const otherBefore = other.colonies[0]!
    const yardIndustry = yardBefore.stockpile.industry
    const yardQueue = yardBefore.queue.length
    const otherIndustry = otherBefore.stockpile.industry
    const otherQueue = otherBefore.queue.length
    const otherBuildings = otherBefore.buildings.map((building) => building.count).join(",")
    runProduction(state, 60)
    const built = state.empires.find((empire) => empire.id === yard.id)!.colonies[0]!
    const idle = state.empires.find((empire) => empire.id === other.id)!.colonies[0]!
    const finished = built.queue.length < yardQueue || built.buildings.some((building) => building.id === "missile-base" && building.count > 0)
    expect(built.stockpile.industry > yardIndustry || finished).toBe(true)
    expect(idle.stockpile.industry).toBe(otherIndustry)
    expect(idle.queue.length).toBe(otherQueue)
    expect(idle.buildings.map((building) => building.count).join(",")).toBe(otherBuildings)
  })
})
