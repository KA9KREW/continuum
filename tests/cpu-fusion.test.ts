import { describe, expect, it } from "vitest"
import { combatantMounts, stepLocalFight } from "../src/sim/combat/encounter"
import { createUniverse } from "../src/sim/generate"

describe("fusion fitting", () => {
  it("mounts fusion beam on a battery that knows it and leaves another empire without it", () => {
    const state = createUniverse("cpu-fusion", "Ada", false)
    const armed = state.empires.find((empire) => !empire.isPlayer)!
    const other = state.empires.find((empire) => !empire.isPlayer && empire.id !== armed.id)!
    armed.research.known = ["physics-laser-cannon", "physics-fusion-beam"]
    const home = armed.colonies[0]!
    home.buildings.push({ id: "missile-base", count: 1 })
    const fleet = armed.fleets[0]!
    fleet.order = "raid"
    fleet.systemId = home.systemId
    state.currentSystemId = home.systemId
    stepLocalFight(state, 0.05, false)
    expect(combatantMounts(state, armed.id)).toContain("fusion-beam")

    const away = other.colonies[0]!
    away.buildings.push({ id: "missile-base", count: 1 })
    state.currentSystemId = away.systemId
    const otherFleet = other.fleets[0]!
    otherFleet.order = "raid"
    otherFleet.systemId = away.systemId
    stepLocalFight(state, 0.05, false)
    expect(combatantMounts(state, other.id)).not.toContain("fusion-beam")
  })
})
