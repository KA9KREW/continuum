import { describe, expect, it } from "vitest"
import { raceById } from "../src/sim/content/races"
import { runProduction } from "../src/sim/away"
import { yardEmpire } from "../src/sim/empire/strategic"
import { createUniverse } from "../src/sim/generate"
import { availableTechs, blankResearch } from "../src/sim/research/engine"

describe("cpu research", () => {
  it("teaches the yard empire one project after a fixed investment", () => {
    const state = createUniverse("cpu-lab", "Ada", false)
    const yard = yardEmpire(state.empires)!
    const field = yard.personality === "science" ? "computers"
      : yard.personality === "trade" ? "sociology"
      : yard.personality === "honor" ? "force-fields"
      : yard.personality === "erratic" ? "power"
      : "physics"
    const project = availableTechs(blankResearch(), raceById(yard.raceId)!).find((tech) => tech.field === field)!
    runProduction(state, 96000)
    const learned = state.empires.find((empire) => empire.id === yard.id)!
    expect(learned.research.known).toContain(project.id)
  })
})
