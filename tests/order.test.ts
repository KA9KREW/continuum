import { describe, expect, it } from "vitest"
import { orderPlayerFleet } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"

describe("player fleet orders", () => {
  it("sends the player fleet to the home system on defend when told to stay home", () => {
    const state = createUniverse("order-seed", "Ada", false)
    const empire = state.empires.find((entry) => entry.isPlayer)!
    const home = empire.colonies[0]!.systemId
    const away = state.catalog.find((system) => system.id !== home)!.id
    empire.fleets.push({
      id: "player-fleet",
      empireId: empire.id,
      systemId: away,
      ships: [{ designId: state.fitting.hullId, count: 1 }],
      order: "raid",
      targetSystemId: away,
      elapsed: 12
    })
    orderPlayerFleet(empire.fleets[0]!, "home", away, home)
    expect(empire.fleets[0]!.systemId).toBe(home)
    expect(empire.fleets[0]!.order).toBe("defend")
  })
})
