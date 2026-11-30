import { describe, expect, it } from "vitest"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"
import { tickChart } from "../src/sim/tick"

describe("chart clock", () => {
  it("advances a colony stockpile while the chart is open and leaves the player ship where it is", () => {
    const state = createUniverse("chart-clock", "Ada", false)
    const ship = playerShip(state)
    ship.speed = 20
    const x = ship.x
    const z = ship.z
    const before = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!.stockpile.industry
    tickChart(state, 0.05)
    const after = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!.stockpile.industry
    expect(after).toBeGreaterThan(before)
    expect(playerShip(state).x).toBe(x)
    expect(playerShip(state).z).toBe(z)
  })
})
