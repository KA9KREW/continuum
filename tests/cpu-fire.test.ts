import { describe, expect, it } from "vitest"
import { colonyBattery, stepLocalFight } from "../src/sim/combat/encounter"
import { createUniverse } from "../src/sim/generate"

describe("cpu colony fire", () => {
  it("includes a non-warlord missile base in a home-system fight only after it is built", () => {
    const state = createUniverse("cpu-fire", "Ada", false)
    const other = state.empires.find((empire) => !empire.isPlayer && empire.personality !== "warlord")!
    const home = other.colonies[0]!
    const fleet = other.fleets[0]!
    fleet.order = "raid"
    fleet.systemId = home.systemId
    state.currentSystemId = home.systemId
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toBeNull()
    home.buildings.push({ id: "missile-base", count: 1 })
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toEqual({ id: "battery-home", empireId: other.id })
  })
})
