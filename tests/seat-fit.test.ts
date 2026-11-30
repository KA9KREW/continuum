import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"
import { commitFitting } from "../src/sim/ships/commit"
import { deriveDesign } from "../src/sim/ships/design"

describe("seated fitting", () => {
  it("writes the derived speed and weapon onto the one player ship", () => {
    const state = createUniverse("seat-fit", "Ada", false)
    const design = deriveDesign(POINT_FRIGATE, state.research.known)
    expect(commitFitting(state, POINT_FRIGATE)).toBe(true)
    const seated = state.ships.filter((ship) => ship.id === state.playerShipId)
    expect(seated).toHaveLength(1)
    expect(seated[0]!.id).toBe("player")
    expect(seated[0]!.speed).toBe(design.speed)
    expect(seated[0]!.weapons?.[0]?.componentId).toBe(design.weapons[0]?.componentId)
    expect(playerShip(state).name).toBe("Long Watch")
  })
})
