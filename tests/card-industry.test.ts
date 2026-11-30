import { describe, expect, it } from "vitest"
import { advanceProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { SCOUT_COST } from "../src/sim/space"
import { tick } from "../src/sim/tick"
import type { Intent } from "../src/sim/types"

const layScout: Intent = {
  thrust: 0,
  turn: 0,
  survey: false,
  bombard: false,
  queueScout: true,
  colonize: false,
  jump: false,
  fire: false,
  standing: null,
  toggleMap: false,
  toggleYard: false
}

describe("colony card industry", () => {
  it("adds the card rate during catch-up, and a scout spend reduces that same industry", () => {
    const state = createUniverse("card-industry", "Ada", false)
    const home = state.bodies.find((body) => body.id === "home")!
    const colony = home.colony!
    const before = colony.industry
    advanceProduction(state, 60)
    expect(colony.industry).toBeCloseTo(before + colony.ratePerMinute, 5)
    const piled = colony.industry
    tick(state, 0.05, layScout)
    expect(piled - colony.industry).toBeCloseTo(SCOUT_COST, 0)
    expect(home.colony).toBe(colony)
  })
})
