import { describe, expect, it } from "vitest"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"
import { tick } from "../src/sim/tick"
import type { Intent } from "../src/sim/types"

const quiet: Intent = {
  thrust: 0,
  turn: 0,
  survey: false,
  bombard: false,
  queueScout: false,
  colonize: false,
  jump: false,
  fire: false,
  standing: null,
  toggleMap: false,
  toggleYard: false
}

describe("belt pirate battle", () => {
  it("resolves an arm belt cutter's shot through the battle step", () => {
    const state = createUniverse("belt-battle", "Ada", false)
    const system = state.catalog.find((entry) => entry.id.startsWith("arm-"))!
    const pirate = system.ships.find((ship) => ship.faction === "pirate")!
    const player = playerShip(state)
    state.currentSystemId = system.id
    state.systemName = system.name
    state.star = system.star
    state.bodies = system.bodies
    pirate.x = 800
    pirate.z = 800
    pirate.speed = 0
    player.x = pirate.x
    player.z = pirate.z + 12
    player.speed = 0
    pirate.heading = Math.atan2(player.x - pirate.x, player.z - pirate.z)
    state.ships = [...system.ships, player]
    const before = player.hp
    for (let i = 0; i < 24; i++) tick(state, 0.05, quiet)
    expect(player.hp).toBeLessThan(before)
    expect(state.log.some((line) => line.includes("Belt cutter hits"))).toBe(true)
    expect(state.log.some((line) => line.includes("rakes"))).toBe(false)
  })
})
