import { describe, expect, it } from "vitest"
import { stepColony } from "../src/sim/colony/economy"
import { advanceProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import type { ColonySheet } from "../src/sim/domain"
import type { UniverseState } from "../src/sim/types"

function playerColony(state: UniverseState) {
  const colony = state.empires.find((empire) => empire.isPlayer)?.colonies[0]
  if (!colony) throw new Error("missing colony")
  return colony
}

function sheetFor(state: UniverseState): ColonySheet {
  const colony = playerColony(state)
  for (const system of state.catalog) {
    if (system.id !== colony.systemId) continue
    const body = system.bodies.find((entry) => entry.id === colony.bodyId)
    if (!body) break
    return {
      systemId: system.id,
      bodyId: body.id,
      kind: body.kind,
      minerals: body.minerals,
      habitability: body.habitability,
      radius: body.radius
    }
  }
  throw new Error("missing sheet")
}

describe("away progress", () => {
  it("adds the industry one minute of colony production would stockpile", () => {
    const state = createUniverse("away-seed", "Ada", false)
    const colony = playerColony(state)
    const expected = stepColony(colony, state.race, sheetFor(state), 60).colony.stockpile.industry
    advanceProduction(state, 60)
    expect(playerColony(state).stockpile.industry).toBeCloseTo(expected, 6)
    expect(playerColony(state).stockpile.industry).toBeGreaterThan(colony.stockpile.industry)
  })
})
