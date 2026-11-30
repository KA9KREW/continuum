import { describe, expect, it } from "vitest"
import { raceById } from "../src/sim/content/races"
import { runProduction } from "../src/sim/away"
import { yardEmpire } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"
import { availableTechs, blankResearch } from "../src/sim/research/engine"

describe("cpu research", () => {
  it("teaches the yard empire one project after a fixed investment and leaves another empire blank", () => {
    const state = createUniverse("cpu-lab", "Ada", false)
    const yard = yardEmpire(state.empires)!
    const other = state.empires.find((empire) => !empire.isPlayer && empire.id !== yard.id)!
    const project = availableTechs(blankResearch(), raceById(yard.raceId)!)[0]!
    runProduction(state, 96000)
    const learned = state.empires.find((empire) => empire.id === yard.id)!
    const idle = state.empires.find((empire) => empire.id === other.id)!
    expect(learned.research.known).toContain(project.id)
    expect(idle.research.known).toEqual([])
  })
})
