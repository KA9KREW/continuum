import { describe, expect, it } from "vitest"
import { advanceProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"

describe("away orders", () => {
  it("moves a ship left on Patrol, and leaves a ship on Hold on that same heading", () => {
    const patrol = createUniverse("away-patrol", "Ada", false)
    const mover = playerShip(patrol)
    mover.standing = "patrol"
    mover.speed = 0
    const x = mover.x
    const z = mover.z
    advanceProduction(patrol, 60)
    expect(mover.standing).toBe("patrol")
    expect(Math.hypot(mover.x - x, mover.z - z)).toBeGreaterThan(1)

    const held = createUniverse("away-hold", "Ada", false)
    const still = playerShip(held)
    still.standing = "hold"
    still.speed = 0
    still.heading = 1.2
    advanceProduction(held, 60)
    expect(still.standing).toBe("hold")
    expect(still.heading).toBe(1.2)
  })
})
