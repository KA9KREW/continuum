import { describe, expect, it } from "vitest"
import { stepLocalFight } from "../src/sim/combat/encounter"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"
import type { Fleet } from "../src/sim/domain"

function fleet(id: string, systemId: string, posture: Fleet["posture"], hullId: string): Fleet {
  return {
    id,
    empireId: "player",
    systemId,
    ships: [{ designId: hullId, count: 1 }],
    order: "defend",
    posture,
    targetSystemId: null,
    elapsed: 0
  }
}

describe("belt escort", () => {
  it("puts a following fleetmate on the player's side of the belt battle and leaves a holding fleetmate out", () => {
    const state = createUniverse("belt-escort", "Ada", false)
    const player = playerShip(state)
    const pirate = state.ships.find((ship) => ship.faction === "pirate")!
    pirate.x = player.x
    pirate.z = player.z + 12
    const empire = state.empires.find((entry) => entry.isPlayer)!
    empire.fleets.push(fleet("follow-fleet", state.currentSystemId, "follow", state.fitting.hullId))
    empire.fleets.push(fleet("hold-fleet", state.currentSystemId, "hold", state.fitting.hullId))
    stepLocalFight(state, 0.05, true)
    const follow = state.ships.find((ship) => ship.id === "mate-follow-fleet-0")
    expect(follow?.faction).toBe("player")
    expect(state.ships.some((ship) => ship.id.startsWith("mate-hold-fleet"))).toBe(false)
    expect(player.id).toBe("player")
    expect(empire.fleets.some((entry) => entry.id === "follow-fleet")).toBe(true)
  })
})
