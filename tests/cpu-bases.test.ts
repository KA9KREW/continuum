import { describe, expect, it } from "vitest"
import { runProduction } from "../src/sim/away"
import { chartColonyRows } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("cpu batteries", () => {
  it("finishes a missile base for a non-warlord and the chart reads that colony record", () => {
    const state = createUniverse("cpu-bases", "Ada", false)
    const other = state.empires.find((empire) => !empire.isPlayer && empire.personality !== "warlord")!
    runProduction(state, 36000)
    const colony = state.empires.find((empire) => empire.id === other.id)!.colonies[0]!
    const armed = colony.buildings.some((building) => building.id === "missile-base" && building.count > 0)
    expect(armed).toBe(true)
    const row = chartColonyRows(state).find((line) => line.includes(` · ${other.name} ·`))
    expect(row).toContain("missile base")
  })
})
