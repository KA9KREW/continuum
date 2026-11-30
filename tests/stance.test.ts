import { describe, expect, it } from "vitest"
import { orderFleetForStance } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("standings and fleets", () => {
  it("sends a neighbor to raid on war and recalls them home on peace", () => {
    const state = createUniverse("stance-seed", "Ada", false)
    const empire = state.empires.find((entry) => !entry.isPlayer && entry.fleets[0])!
    const home = empire.colonies[0]!.systemId
    orderFleetForStance(empire, "war", state.currentSystemId)
    expect(empire.fleets[0]!.order).toBe("raid")
    expect(empire.fleets[0]!.systemId).toBe(state.currentSystemId)
    orderFleetForStance(empire, "peace", state.currentSystemId)
    expect(empire.fleets[0]!.order).toBe("defend")
    expect(empire.fleets[0]!.systemId).toBe(home)
  })
})
