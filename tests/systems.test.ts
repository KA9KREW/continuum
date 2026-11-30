import { describe, expect, it } from "vitest"
import { createUniverse } from "../src/sim/generate"

describe("seeded systems", () => {
  it("builds twelve systems and keeps the home body ids", () => {
    const state = createUniverse("twelve-arms", "Ada", false)
    expect(state.catalog).toHaveLength(12)
    const home = state.catalog[0]!
    expect(home.bodies.map((body) => body.id).sort()).toEqual(["belt", "giant", "home", "inner", "neighbor", "outer"])
  })
})
