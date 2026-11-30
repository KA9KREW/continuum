import { describe, expect, it } from "vitest"
import { chartUnsettledSites } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("unsettled chart", () => {
  it("lists an uncolonized colony site and leaves the home body off", () => {
    const state = createUniverse("unsettled-chart", "Ada", false)
    const ids = chartUnsettledSites(state).map((site) => site.id)
    expect(ids).toContain("neighbor")
    expect(ids).not.toContain("home")
  })
})
