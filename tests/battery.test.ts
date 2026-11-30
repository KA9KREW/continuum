import { describe, expect, it } from "vitest"
import { colonyBattery, stepLocalFight } from "../src/sim/combat/encounter"
import { createUniverse } from "../src/sim/generate"

describe("colony battery", () => {
  it("includes the home battery in a home-system fight and leaves it out of a fight elsewhere", () => {
    const state = createUniverse("battery-seed", "Ada", false)
    const home = state.currentSystemId
    const enemy = state.empires.find((entry) => !entry.isPlayer && entry.fleets[0])!
    enemy.fleets[0]!.systemId = home
    enemy.fleets[0]!.order = "raid"
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toEqual({ id: "battery-home", empireId: "player" })
    const away = state.catalog.find((system) => system.id !== home)!
    state.currentSystemId = away.id
    enemy.fleets[0]!.systemId = away.id
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toBeNull()
  })
})
