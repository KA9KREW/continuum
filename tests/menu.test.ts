import { describe, expect, it } from "vitest"
import { raceById } from "../src/sim/content/races"
import { createUniverse } from "../src/sim/generate"
import { commitFitting } from "../src/sim/ships/commit"
import { tick } from "../src/sim/tick"
import type { Intent } from "../src/sim/types"

const quiet: Intent = {
  thrust: 0,
  turn: 0,
  survey: false,
  bombard: false,
  queueScout: false,
  colonize: false,
  jump: false,
  fire: false,
  standing: null,
  toggleMap: false,
  toggleYard: false
}

describe("menus drive the rules", () => {
  it("stores the chosen race, rejects an illegal fit, and trains research when points arrive", () => {
    const psilon = raceById("psilon")!
    const state = createUniverse("menu-seed", "Ada", false, psilon)
    expect(state.race.id).toBe("psilon")

    const illegal = commitFitting(state, {
      id: "illegal",
      name: "Illegal",
      hullId: "frigate",
      parts: Array.from({ length: 8 }, (_, index) => ({ slot: `g${index}`, componentId: "point-laser" }))
    })
    expect(illegal).toBe(false)
    expect(state.fitting.id).toBe("point-frigate")

    const before = Object.values(state.research.progress).reduce((sum, value) => sum + value, 0)
    for (let i = 0; i < 80; i++) tick(state, 0.05, quiet)
    const after = Object.values(state.research.progress).reduce((sum, value) => sum + value, 0)
    expect(after).toBeGreaterThan(before)
  })
})
