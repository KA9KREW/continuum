import { describe, expect, it } from "vitest"
import { colonyBattery, stepLocalFight } from "../src/sim/combat/encounter"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"

describe("battery loss", () => {
  it("stops counting the colony as missile-armed after the battery structure hits zero", () => {
    const state = createUniverse("loss-seed", "Ada", false)
    const colony = state.empires.find((entry) => entry.isPlayer)!.colonies[0]!
    colony.buildings.push({ id: "missile-base", count: 1 })
    const enemy = state.empires.find((entry) => !entry.isPlayer && entry.fleets[0])!
    enemy.fleets[0]!.systemId = state.currentSystemId
    enemy.fleets[0]!.order = "raid"
    const player = playerShip(state)
    const origin = { x: player.x, z: player.z }
    stepLocalFight(state, 0.05, false)
    player.x = origin.x + 800
    player.z = origin.z + 800
    for (const ship of state.ships) {
      if (!ship.id.startsWith("fleet-")) continue
      ship.x = origin.x
      ship.z = origin.z
    }
    for (let step = 0; step < 400 && colonyBattery(state); step++) stepLocalFight(state, 0.05, false)
    expect(colony.buildings.find((entry) => entry.id === "missile-base")?.count ?? 0).toBe(0)
  })
})
