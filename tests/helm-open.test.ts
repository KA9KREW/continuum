import { describe, expect, it } from "vitest"
import { chartUnsettledSites, helmUnsettledSites } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("helm open sites", () => {
  it("lists unsettled colony sites in the current system and leaves another system out", () => {
    const state = createUniverse("helm-open", "Ada", false)
    const open = chartUnsettledSites(state)
    const here = open.filter((site) => state.bodies.some((body) => body.id === site.id)).map((site) => site.id)
    const away = open.find((site) => !state.bodies.some((body) => body.id === site.id))!
    const ids = helmUnsettledSites(state).map((site) => site.id)
    expect(ids).toEqual(here)
    expect(ids).not.toContain(away.id)
  })
})
