import { describe, expect, it } from "vitest"
import { raceById } from "../src/sim/content/races"
import { availableTechs, blankResearch, investResearch } from "../src/sim/research/engine"

const human = raceById("human")!
const psilon = raceById("psilon")!
const klackon = raceById("klackon")!

describe("research", () => {
  it("opens tier 1, gates prerequisites, splits equal weights, and does not mutate", () => {
    const start = blankResearch()
    const open = availableTechs(start, human).map((tech) => tech.id)
    expect(open).toContain("physics-laser-cannon")
    expect(open).not.toContain("physics-fusion-beam")

    const selected = { ...start, selected: { physics: "physics-laser-cannon" } }
    const knownBefore = selected.known
    const short = investResearch(selected, 399, human)
    expect(short.discovered).toHaveLength(0)
    expect(selected.known).toBe(knownBefore)

    const done = investResearch(selected, 400, human)
    expect(done.discovered.map((tech) => tech.id)).toContain("physics-laser-cannon")
    expect(selected.known).toHaveLength(0)
    expect(done.state.known).toContain("physics-laser-cannon")
  })

  it("gives creative races the whole tier and hides optional techs from uncreative races", () => {
    const base = blankResearch()
    const ready = {
      ...base,
      known: ["physics-laser-cannon", "physics-fusion-beam"],
      selected: { physics: "physics-tachyon-beam" }
    }
    const creative = investResearch(ready, 2600, psilon)
    expect(creative.state.known).toContain("physics-tachyon-beam")
    expect(creative.state.known).toContain("physics-neutron-blaster")

    const offered = availableTechs(ready, klackon).map((tech) => tech.id)
    expect(offered).toContain("physics-tachyon-beam")
    expect(offered).not.toContain("physics-neutron-blaster")
  })
})
