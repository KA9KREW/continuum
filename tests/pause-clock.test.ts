import { describe, expect, it } from "vitest"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"
import { tickPause } from "../src/sim/tick"

describe("pause clock", () => {
  it("advances a colony stockpile and leaves the player ship where it is", () => {
    const state = createUniverse("pause-clock", "Ada", false)
    const ship = playerShip(state)
    ship.speed = 20
    const x = ship.x
    const z = ship.z
    const before = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!.stockpile.industry
    tickPause(state, 0.05)
    const after = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!.stockpile.industry
    expect(after).toBeGreaterThan(before)
    expect(playerShip(state).x).toBe(x)
    expect(playerShip(state).z).toBe(z)
  })
})
