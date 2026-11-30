import { describe, expect, it } from "vitest"
import { colonyChoice } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("colony choice", () => {
  it("opens the queue for an owned colony in system and only the system name from another system", () => {
    const state = createUniverse("colony-choice", "Ada", false)
    const home = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    const here = state.catalog.find((system) => system.id === home.systemId)!
    const away = state.catalog.find((system) => system.id !== home.systemId)!
    state.currentSystemId = home.systemId
    expect(colonyChoice(state, home).kind).toBe("queue")
    state.currentSystemId = away.id
    expect(colonyChoice(state, home)).toEqual({ kind: "system", name: here.bodies.find((body) => body.id === home.bodyId)?.name ?? home.bodyId, system: here.name })
  })
})
