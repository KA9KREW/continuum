import { describe, expect, it } from "vitest"
import { selectHelmBody } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("helm body selection", () => {
  it("sets the selected body id when a current-system body is chosen", () => {
    const state = createUniverse("helm-body", "Ada", false)
    const body = state.bodies.find((entry) => entry.id === "belt")!
    selectHelmBody(state, body.id)
    expect(state.selectedId).toBe(body.id)
  })
})
