import { describe, expect, it } from "vitest"
import { unsettledChoice } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"

describe("unsettled choice", () => {
  it("offers colonize in survey range and withholds it from another system", () => {
    const state = createUniverse("unsettled-choice", "Ada", false)
    const body = state.bodies.find((entry) => entry.id === "neighbor")!
    const at = bodyPosition(body, state.universeSeconds)
    const ship = playerShip(state)
    ship.x = at.x
    ship.z = at.z
    expect(unsettledChoice(state, "neighbor")).toBe("colonize")
    state.currentSystemId = state.catalog.find((system) => system.id !== state.currentSystemId)!.id
    expect(unsettledChoice(state, "neighbor")).not.toBe("colonize")
  })
})
