import { describe, expect, it } from "vitest"
import { advanceProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { homeBody, playerShip } from "../src/sim/space"

describe("away progress", () => {
  it("moves research and finishes a paid colony job without moving the ship or the briefing yard", () => {
    const state = createUniverse("away-seed", "Ada", false)
    const ship = playerShip(state)
    const x = ship.x
    const yard = homeBody(state).colony!.industry
    const before = Object.values(state.research.progress).reduce((sum, value) => sum + value, 0)
    const colony = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    colony.stockpile.industry = 80
    colony.queue.push({ id: "pad", kind: "building", targetId: "starport", cost: 40, spent: 0, duration: 1, elapsed: 0 })

    advanceProduction(state, 90)

    const after = Object.values(state.research.progress).reduce((sum, value) => sum + value, 0)
    const ruled = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    expect(after).toBeGreaterThan(before)
    expect(ruled.buildings.some((building) => building.id === "starport")).toBe(true)
    expect(ship.x).toBe(x)
    expect(homeBody(state).colony!.industry).toBe(yard)
    expect(state.universeSeconds).toBe(0)
  })
})
