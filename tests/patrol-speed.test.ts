import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { advanceProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"
import { commitFitting } from "../src/sim/ships/commit"
import { deriveDesign } from "../src/sim/ships/design"
import type { ShipDesignDraft } from "../src/sim/domain"

function withEngine(componentId: string): ShipDesignDraft {
  return {
    ...POINT_FRIGATE,
    parts: POINT_FRIGATE.parts.map((part) => (part.slot === "engine" ? { slot: part.slot, componentId } : { ...part }))
  }
}

function awayDistance(componentId: string, tech: string | null): number {
  const state = createUniverse(`patrol-${componentId}`, "Ada", false)
  if (tech) state.research.known.push(tech)
  expect(commitFitting(state, withEngine(componentId))).toBe(true)
  const ship = playerShip(state)
  ship.standing = "patrol"
  ship.speed = 0
  const x = ship.x
  const z = ship.z
  advanceProduction(state, 60)
  return Math.hypot(ship.x - x, ship.z - z)
}

describe("away patrol speed", () => {
  it("travels farther with a faster committed engine, and Hold does not take a new heading", () => {
    const slow = deriveDesign(withEngine("chemical-drive"), []).speed
    const fast = deriveDesign(withEngine("nuclear-drive"), ["power-nuclear-drive"]).speed
    expect(fast).toBeGreaterThan(slow)
    expect(awayDistance("nuclear-drive", "power-nuclear-drive")).toBeGreaterThan(awayDistance("chemical-drive", null))

    const state = createUniverse("patrol-hold", "Ada", false)
    const ship = playerShip(state)
    ship.standing = "hold"
    ship.speed = 0
    ship.heading = 1.2
    advanceProduction(state, 60)
    expect(ship.standing).toBe("hold")
    expect(ship.heading).toBe(1.2)
  })
})
