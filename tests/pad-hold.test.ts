import { describe, expect, it } from "vitest"
import { setStance } from "../src/sim/diplomacy/relations"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import { stepPadRaid } from "../src/sim/tick"
import type { UniverseState } from "../src/sim/types"

function hostilePad(seed: string, standing: "hold" | "patrol"): { state: UniverseState; garrison: number } {
  const state = createUniverse(seed, "Ada", false)
  const empire = state.empires.find((entry) => !entry.isPlayer && entry.colonies[0])!
  state.relations = setStance(setStance(state.relations, "player", empire.id, "war"), empire.id, "player", "war")
  const colony = empire.colonies[0]!
  const system = state.catalog.find((entry) => entry.id === colony.systemId)!
  state.currentSystemId = system.id
  state.systemName = system.name
  state.star = system.star
  state.bodies = system.bodies
  state.view = "yard"
  const body = system.bodies.find((entry) => entry.id === colony.bodyId)!
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 6, build: null }
  state.selectedId = body.id
  const at = bodyPosition(body, state.universeSeconds)
  const ship = playerShip(state)
  ship.x = at.x
  ship.z = at.z
  ship.standing = standing
  state.ships = [ship]
  return { state, garrison: 6 }
}

describe("pad hold", () => {
  it("holds the trooper's fire and still lets the garrison shoot, and Patrol keeps both sides firing", () => {
    const held = hostilePad("pad-hold", "hold")
    const heldBody = held.state.bodies.find((body) => body.id === held.state.selectedId)!
    stepPadRaid(held.state, 0.5)
    expect(heldBody.colony?.garrison).toBe(held.garrison)
    expect(held.state.view).toBe("helm")

    const moving = hostilePad("pad-patrol", "patrol")
    const movingBody = moving.state.bodies.find((body) => body.id === moving.state.selectedId)!
    stepPadRaid(moving.state, 0.5)
    expect(movingBody.colony?.garrison ?? 0).toBeLessThan(moving.garrison)
    expect(moving.state.view).toBe("helm")
  })
})
