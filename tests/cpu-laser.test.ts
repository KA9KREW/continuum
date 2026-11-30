import { describe, expect, it } from "vitest"
import { combatantMounts, stepLocalFight } from "../src/sim/combat/encounter"
import { yardEmpire } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("laser fitting", () => {
  it("mounts the laser cannon on the yard empire's next battery and leaves another empire without it", () => {
    const state = createUniverse("cpu-laser", "Ada", false)
    const yard = yardEmpire(state.empires)!
    const other = state.empires.find((empire) => !empire.isPlayer && empire.id !== yard.id)!
    yard.research.known = ["physics-laser-cannon"]
    const home = yard.colonies[0]!
    home.buildings.push({ id: "missile-base", count: 1 })
    const fleet = yard.fleets[0]!
    fleet.order = "raid"
    fleet.systemId = home.systemId
    state.currentSystemId = home.systemId
    stepLocalFight(state, 0.05, false)
    expect(combatantMounts(state, yard.id)).toContain("laser-cannon")

    const away = other.colonies[0]!
    state.currentSystemId = away.systemId
    const otherFleet = other.fleets[0]!
    otherFleet.order = "raid"
    otherFleet.systemId = away.systemId
    stepLocalFight(state, 0.05, false)
    expect(combatantMounts(state, other.id)).not.toContain("laser-cannon")
  })
})
