import { describe, expect, it } from "vitest"
import { helmOpenSiteLine, helmUnsettledSites } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("helm open-site line", () => {
  it("counts the current system's open-site list", () => {
    const state = createUniverse("helm-open-line", "Ada", false)
    const count = helmUnsettledSites(state).length
    expect(helmOpenSiteLine(state)).toBe(`${state.systemName} · ${count} open colony sites`)
  })
})
