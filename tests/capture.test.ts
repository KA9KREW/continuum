import { describe, expect, it } from "vitest"
import { claimFallenColony } from "../src/sim/combat/encounter"
import { setStance } from "../src/sim/diplomacy/relations"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import type { Empire } from "../src/sim/domain"
import type { UniverseState } from "../src/sim/types"

function place(state: UniverseState, empire: Empire, habitat: number, reached: boolean): void {
  const colony = empire.colonies[0]!
  colony.queue = [{ id: `${empire.id}-job`, kind: "building", targetId: "missile-base", cost: 50, spent: 0, duration: 1, elapsed: 0 }]
  const system = state.catalog.find((entry) => entry.id === colony.systemId)!
  state.currentSystemId = system.id
  state.bodies = system.bodies
  state.star = system.star
  state.view = "helm"
  const body = system.bodies.find((entry) => entry.id === colony.bodyId)!
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: habitat, habitatMax: 80, garrison: 0, build: null }
  state.selectedId = body.id
  const at = bodyPosition(body, state.universeSeconds)
  const ship = playerShip(state)
  ship.x = at.x + (reached ? 0 : 500)
  ship.z = at.z + (reached ? 0 : 500)
}

describe("colony capture", () => {
  it("gives a zero-habitat colony to the player in range and leaves one out of range with its queue", () => {
    const state = createUniverse("capture", "Ada", false)
    const [near, far] = state.empires.filter((empire) => !empire.isPlayer)
    for (const empire of [near!, far!]) {
      state.relations = setStance(setStance(state.relations, "player", empire.id, "war"), empire.id, "player", "war")
    }
    const nearId = near!.colonies[0]!.bodyId
    place(state, near!, 0, true)
    claimFallenColony(state)
    const player = state.empires.find((empire) => empire.isPlayer)!
    const taken = player.colonies.find((colony) => colony.bodyId === nearId)
    expect(taken?.ownerId).toBe(player.id)
    expect(taken?.queue).toEqual([])
    expect(near!.colonies.some((colony) => colony.bodyId === nearId)).toBe(false)
    place(state, far!, 0, false)
    claimFallenColony(state)
    expect(far!.colonies[0]!.queue).toHaveLength(1)
    expect(far!.colonies[0]!.ownerId).toBe(far!.id)
    expect(player.colonies.some((colony) => colony.bodyId === far!.colonies[0]!.bodyId)).toBe(false)
  })
})
