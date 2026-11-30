import { describe, expect, it } from "vitest"
import { chartUnsettledSites, unsettledChoice } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"
import { gatesFor, playerShip } from "../src/sim/space"

describe("unsettled lane", () => {
  it("resolves to the jump target in gate range and withholds it out of range", () => {
    const state = createUniverse("unsettled-lane", "Ada", false)
    const site = chartUnsettledSites(state).find((entry) => {
      const home = state.catalog.find((system) => system.bodies.some((body) => body.id === entry.id))
      return home && home.id !== state.currentSystemId
    })!
    const system = state.catalog.find((entry) => entry.bodies.some((body) => body.id === site.id))!
    const gate = gatesFor(state).find((entry) => entry.id === system.id)!
    const ship = playerShip(state)
    ship.x = gate.x
    ship.z = gate.z
    expect(unsettledChoice(state, site.id)).toBe(system.id)
    ship.x = 0
    ship.z = 0
    expect(unsettledChoice(state, site.id)).not.toBe(system.id)
  })
})
