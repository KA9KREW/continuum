import { describe, expect, it } from "vitest"
import { stepLocalFight } from "../src/sim/combat/encounter"
import { combatHull } from "../src/sim/combat/volley"
import { createUniverse } from "../src/sim/generate"
import { deriveDesign } from "../src/sim/ships/design"
import { playerShip } from "../src/sim/space"

describe("following fleetmate", () => {
  it("adds one ship of the fitted hull on the player's side of the hostile fight", () => {
    const state = createUniverse("escort-seed", "Ada", false)
    const enemy = state.empires.find((entry) => !entry.isPlayer && entry.fleets[0])!
    enemy.fleets[0]!.systemId = state.currentSystemId
    enemy.fleets[0]!.order = "raid"
    const player = state.empires.find((entry) => entry.isPlayer)!
    player.fleets.push({
      id: "player-fleet",
      empireId: player.id,
      systemId: state.currentSystemId,
      ships: [{ designId: state.fitting.hullId, count: 1 }],
      order: "defend",
      posture: "follow",
      targetSystemId: null,
      elapsed: 0
    })
    stepLocalFight(state, 0.05, true)
    const fitted = deriveDesign(state.fitting, state.research.known)
    const mate = state.ships.find((ship) => ship.id === "mate-player-fleet-0")
    expect(mate).toMatchObject({ name: state.fitting.name, faction: "player", hpMax: combatHull(fitted, state.race.shipDefense).hpMax })
    expect(playerShip(state).name).toBe("Long Watch")
  })
})
