import { describe, expect, it } from "vitest"
import { raceById } from "../src/sim/content/races"
import { blankResearch, clearProject, investResearch, selectProject } from "../src/sim/research/engine"

describe("research clear", () => {
  it("leaves the field with no project, and a later invest does not advance the cleared tech", () => {
    const human = raceById("human")!
    const chosen = selectProject(blankResearch(), "physics-laser-cannon", human)
    chosen.progress["physics-laser-cannon"] = 12
    const cleared = clearProject(chosen, "physics")
    expect(cleared.selected.physics).toBeUndefined()
    const invested = investResearch(cleared, 400, human)
    expect(invested.state.progress["physics-laser-cannon"]).toBe(12)
    expect(invested.state.known).not.toContain("physics-laser-cannon")
  })
})
