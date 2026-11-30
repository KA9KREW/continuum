import { describe, expect, it } from "vitest"
import { chartColonyRows } from "../src/sim/chart"
import { claimFallenColony } from "../src/sim/combat/encounter"
import { setStance } from "../src/sim/diplomacy/relations"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import type { Empire } from "../src/sim/domain"
import type { UniverseState } from "../src/sim/types"

function place(state: UniverseState, empire: Empire): void {
  const colony = empire.colonies[0]!
  const system = state.catalog.find((entry) => entry.id === colony.systemId)!
  state.currentSystemId = system.id
  state.bodies = system.bodies
  state.star = system.star
  state.view = "helm"
  const body = system.bodies.find((entry) => entry.id === colony.bodyId)!
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 0, habitatMax: 80, garrison: 0, build: null }
  state.selectedId = body.id
  const at = bodyPosition(body, state.universeSeconds)
  const ship = playerShip(state)
  ship.x = at.x
  ship.z = at.z
}

describe("star chart", () => {
  it("names the player as owner of a colony after it transfers", () => {
    const state = createUniverse("chart", "Ada", false)
    const player = state.empires.find((empire) => empire.isPlayer)!
    const other = state.empires.find((empire) => !empire.isPlayer)!
    state.relations = setStance(setStance(state.relations, "player", other.id, "war"), other.id, "player", "war")
    const bodyId = other.colonies[0]!.bodyId
    place(state, other)
    const body = state.bodies.find((entry) => entry.id === bodyId)!
    claimFallenColony(state)
    const row = chartColonyRows(state).find((line) => line.startsWith(`${body.name} ·`))
    expect(row).toContain(player.name)
  })
})
