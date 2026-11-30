import { describe, expect, it } from "vitest"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import { stepPadRaid } from "../src/sim/tick"
import type { Empire } from "../src/sim/domain"
import type { UniverseState } from "../src/sim/types"

function stand(state: UniverseState, empire: Empire, reached: boolean): void {
  const colony = empire.colonies[0]!
  const system = state.catalog.find((entry) => entry.id === colony.systemId)!
  state.currentSystemId = system.id
  state.bodies = system.bodies
  state.star = system.star
  state.view = "yard"
  const body = system.bodies.find((entry) => entry.id === colony.bodyId)!
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 6, build: null }
  state.selectedId = body.id
  const at = bodyPosition(body, state.universeSeconds)
  const ship = playerShip(state)
  ship.x = at.x + (reached ? 0 : 500)
  ship.z = at.z
  ship.hp = 40
  ship.shield = 0
  ship.armor = 0
}

describe("pad guns", () => {
  it("chips the ship inside yard range and leaves the hull alone outside it", () => {
    const state = createUniverse("flak", "Ada", false)
    const [near, far] = state.empires.filter((empire) => !empire.isPlayer)
    stand(state, near!, true)
    const before = playerShip(state).hp
    stepPadRaid(state, 0.5)
    expect(playerShip(state).hp).toBeLessThan(before)
    stand(state, far!, false)
    const parked = playerShip(state).hp
    stepPadRaid(state, 0.5)
    expect(playerShip(state).hp).toBe(parked)
  })
})
