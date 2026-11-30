import { describe, expect, it } from "vitest"
import { orderPlayerFleet, sendPlayerFleet } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("fleet lane order", () => {
  it("sends the player fleet to that system with the hold placement, and Hold still defends the current system", () => {
    const state = createUniverse("fleet-lane", "Ada", false)
    const empire = state.empires.find((entry) => entry.isPlayer)!
    const home = empire.colonies[0]!.systemId
    const destination = state.catalog.find((system) => system.id !== home)!.id
    empire.fleets.push({
      id: "player-fleet",
      empireId: empire.id,
      systemId: home,
      ships: [{ designId: state.fitting.hullId, count: 1 }],
      order: "defend",
      posture: "hold",
      targetSystemId: null,
      elapsed: 0
    })
    const fleet = empire.fleets[0]!
    sendPlayerFleet(fleet, destination)
    expect(fleet.systemId).toBe(destination)
    expect(fleet.order).toBe("defend")
    orderPlayerFleet(fleet, "hold", home, home)
    expect(fleet.systemId).toBe(home)
  })
})
