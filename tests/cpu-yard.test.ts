import { describe, expect, it } from "vitest"
import { runProduction } from "../src/sim/away"
import { yardEmpire } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("cpu yard", () => {
  it("advances the warlord colony on the clock", () => {
    const state = createUniverse("cpu-yard", "Ada", false)
    const yard = yardEmpire(state.empires)!
    const yardBefore = yard.colonies[0]!
    const yardIndustry = yardBefore.stockpile.industry
    const yardQueue = yardBefore.queue.length
    runProduction(state, 60)
    const built = state.empires.find((empire) => empire.id === yard.id)!.colonies[0]!
    const finished = built.queue.length < yardQueue || built.buildings.some((building) => building.id === "missile-base" && building.count > 0)
    expect(built.stockpile.industry > yardIndustry || finished).toBe(true)
  })
})
