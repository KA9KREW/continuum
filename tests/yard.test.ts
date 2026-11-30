import { describe, expect, it } from "vitest"
import { runProduction } from "../src/sim/away"
import { deriveDesign } from "../src/sim/ships/design"
import { createUniverse } from "../src/sim/generate"
import { playerShip } from "../src/sim/space"

describe("colony yard", () => {
  it("adds one ship of the fitted hull to the player fleet when the job completes", () => {
    const state = createUniverse("yard-seed", "Ada", false)
    const before = state.ships.map((ship) => ship.id)
    const design = deriveDesign(state.fitting, state.research.known)
    const colony = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    colony.stockpile.industry = design.cost
    colony.queue.push({ id: "lay-1", kind: "ship", targetId: state.fitting.id, cost: design.cost, spent: 0, duration: 1, elapsed: 0 })
    runProduction(state, 60)
    const fleet = state.empires.find((empire) => empire.isPlayer)!.fleets[0]!
    expect(fleet.ships).toEqual([{ designId: state.fitting.hullId, count: 1 }])
    expect(fleet.systemId).toBe(state.currentSystemId)
    expect(fleet.order).toBe("defend")
    expect(state.ships.map((ship) => ship.id)).toEqual(before)
    expect(playerShip(state).name).toBe("Long Watch")
  })
})
