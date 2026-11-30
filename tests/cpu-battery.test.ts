import { describe, expect, it } from "vitest"
import { colonyBattery, stepLocalFight } from "../src/sim/combat/encounter"
import { yardEmpire } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("warlord battery", () => {
  it("includes the finished warlord battery in a fight at its home system and leaves it out elsewhere", () => {
    const state = createUniverse("cpu-battery", "Ada", false)
    const yard = yardEmpire(state.empires)!
    const home = yard.colonies[0]!
    home.buildings.push({ id: "missile-base", count: 1 })
    const fleet = yard.fleets[0]!
    fleet.order = "raid"
    fleet.systemId = home.systemId
    state.currentSystemId = home.systemId
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toEqual({ id: "battery-home", empireId: yard.id })
    const elsewhere = state.catalog.find((system) => system.id !== home.systemId && !state.empires.some((empire) => empire.isPlayer && empire.colonies.some((colony) => colony.systemId === system.id)))!
    state.currentSystemId = elsewhere.id
    fleet.systemId = elsewhere.id
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toBeNull()
  })
})
