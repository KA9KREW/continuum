import { describe, expect, it } from "vitest"
import { bombard } from "../src/sim/combat/encounter"
import { setStance } from "../src/sim/diplomacy/relations"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import type { BodyState, UniverseState } from "../src/sim/types"
import type { Empire } from "../src/sim/domain"

function sitOn(state: UniverseState, empire: Empire): BodyState {
  const colony = empire.colonies[0]!
  const system = state.catalog.find((entry) => entry.id === colony.systemId)!
  state.currentSystemId = system.id
  state.systemName = system.name
  state.bodies = system.bodies
  state.star = system.star
  state.view = "helm"
  const body = system.bodies.find((entry) => entry.id === colony.bodyId)!
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 0, build: null }
  state.selectedId = body.id
  const at = bodyPosition(body, state.universeSeconds)
  const ship = playerShip(state)
  ship.x = at.x
  ship.z = at.z
  return body
}

describe("bombardment", () => {
  it("damages a war colony in range and leaves a peace colony intact", () => {
    const state = createUniverse("bombard", "Ada", false)
    const [war, peace] = state.empires.filter((empire) => !empire.isPlayer)
    state.relations = setStance(setStance(state.relations, "player", war!.id, "war"), war!.id, "player", "war")
    const warBody = sitOn(state, war!)
    const warHabitat = warBody.colony!.habitatHp
    const warBattery = war!.colonies[0]!.buildings.map((building) => `${building.id}:${building.count}`).join(",")
    bombard(state)
    const warLostHabitat = warBody.colony!.habitatHp < warHabitat
    const warLostBattery = war!.colonies[0]!.buildings.map((building) => `${building.id}:${building.count}`).join(",") !== warBattery
    expect(warLostHabitat || warLostBattery).toBe(true)
    const peaceBody = sitOn(state, peace!)
    const peaceHabitat = peaceBody.colony!.habitatHp
    const peaceBattery = peace!.colonies[0]!.buildings.map((building) => `${building.id}:${building.count}`).join(",")
    bombard(state)
    expect(peaceBody.colony!.habitatHp).toBe(peaceHabitat)
    expect(peace!.colonies[0]!.buildings.map((building) => `${building.id}:${building.count}`).join(",")).toBe(peaceBattery)
  })
})
