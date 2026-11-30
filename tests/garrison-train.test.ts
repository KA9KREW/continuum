import { describe, expect, it } from "vitest"
import { runProduction } from "../src/sim/away"
import { queueGarrison } from "../src/sim/colony/garrison"
import { createUniverse } from "../src/sim/generate"

describe("garrison training", () => {
  it("adds one to the garrison the yard defense reads, and a colony the player does not own stays the same", () => {
    const state = createUniverse("garrison-train", "Ada", false)
    const colony = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    const body = state.bodies.find((entry) => entry.id === colony.bodyId)!
    const before = body.colony!.garrison
    const foreign = state.empires.find((empire) => !empire.isPlayer)!.colonies[0]!
    const foreignBody = state.catalog.find((system) => system.id === foreign.systemId)!.bodies.find((entry) => entry.id === foreign.bodyId)!
    foreignBody.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 3, build: null }
    colony.stockpile.industry = 20
    expect(queueGarrison(state, foreign)).toBe(false)
    expect(queueGarrison(state, colony)).toBe(true)
    runProduction(state, 60)
    expect(body.colony!.garrison).toBe(before + 1)
    expect(foreignBody.colony.garrison).toBe(3)
  })
})
