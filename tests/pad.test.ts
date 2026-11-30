import { describe, expect, it } from "vitest"
import { setStance } from "../src/sim/diplomacy/relations"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import { stepPadRaid } from "../src/sim/tick"
import type { Empire } from "../src/sim/domain"
import type { UniverseState } from "../src/sim/types"

function stand(state: UniverseState, empire: Empire, habitat: number, garrison: number): string {
  const colony = empire.colonies[0]!
  colony.queue = [{ id: `${empire.id}-job`, kind: "building", targetId: "missile-base", cost: 50, spent: 0, duration: 1, elapsed: 0 }]
  const system = state.catalog.find((entry) => entry.id === colony.systemId)!
  state.currentSystemId = system.id
  state.bodies = system.bodies
  state.star = system.star
  state.view = "yard"
  const body = system.bodies.find((entry) => entry.id === colony.bodyId)!
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: habitat, habitatMax: 80, garrison, build: null }
  state.selectedId = body.id
  const at = bodyPosition(body, state.universeSeconds)
  const ship = playerShip(state)
  ship.x = at.x
  ship.z = at.z
  return body.id
}

describe("pad raid", () => {
  it("transfers a zero-habitat pad while the trooper is on it, and a downed trooper leaves the colony", () => {
    const state = createUniverse("pad", "Ada", false)
    const [near, far] = state.empires.filter((empire) => !empire.isPlayer)
    for (const empire of [near!, far!]) {
      state.relations = setStance(setStance(state.relations, "player", empire.id, "war"), empire.id, "player", "war")
    }
    const nearId = stand(state, near!, 0, 0)
    stepPadRaid(state, 0.5)
    const player = state.empires.find((empire) => empire.isPlayer)!
    const taken = player.colonies.find((colony) => colony.bodyId === nearId)
    expect(taken?.ownerId).toBe(player.id)
    expect(taken?.queue).toEqual([])
    expect(near!.colonies.some((colony) => colony.bodyId === nearId)).toBe(false)
    const farId = stand(state, far!, 80, 6)
    stepPadRaid(state, 0.5)
    expect(state.view).toBe("helm")
    expect(far!.colonies.find((colony) => colony.bodyId === farId)?.ownerId).toBe(far!.id)
    expect(far!.colonies.find((colony) => colony.bodyId === farId)?.queue).toHaveLength(1)
    expect(player.colonies.some((colony) => colony.bodyId === farId)).toBe(false)
  })
})
