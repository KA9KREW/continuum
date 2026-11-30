import { describe, expect, it } from "vitest"
import { stepLocalFight } from "../src/sim/combat/encounter"
import { setStance } from "../src/sim/diplomacy/relations"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"

describe("fleet fight", () => {
  it("steps a hostile squadron with the battle step so point defense intercepts a missile", () => {
    const state = createUniverse("fight-seed", "Ada", false)
    const empire = state.empires.find((entry) => !entry.isPlayer && entry.fleets[0])!
    empire.fleets[0]!.systemId = state.currentSystemId
    state.fitting = {
      id: "rack",
      name: "Rack",
      hullId: "frigate",
      parts: [
        { slot: "engine", componentId: "chemical-drive" },
        { slot: "rack", componentId: "nuclear-missile" }
      ]
    }
    state.research = { ...state.research, known: [...state.research.known, "chemistry-nuclear-missile"] }
    state.relations = setStance(setStance(state.relations, "player", empire.id, "war"), empire.id, "player", "war")
    stepLocalFight(state, 0.05, false)
    const player = playerShip(state)
    player.heading = 0
    for (const ship of state.ships) {
      if (!ship.id.startsWith("fleet-")) continue
      ship.x = player.x + 18
      ship.z = player.z
      ship.heading = Math.PI
    }
    for (let i = 0; i < 40; i++) stepLocalFight(state, 0.05, true)
    expect(state.ships.some((ship) => ship.id.startsWith("fleet-"))).toBe(true)
    expect(state.log.some((line) => line.includes("intercepts"))).toBe(true)
  })
})