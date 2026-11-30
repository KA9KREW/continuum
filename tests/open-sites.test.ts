import { describe, expect, it } from "vitest"
import { chartOpenSites, chartUnsettledSites } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("open sites", () => {
  it("counts the unsettled list and leaves the home body out", () => {
    const state = createUniverse("open-sites", "Ada", false)
    const sites = chartUnsettledSites(state)
    expect(chartOpenSites(state)).toBe(sites.length)
    expect(sites.map((site) => site.id)).not.toContain("home")
  })
})
