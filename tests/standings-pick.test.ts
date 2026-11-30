import { describe, expect, it } from "vitest"
import { coloniesOwnedBy } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"

describe("standings selection", () => {
  it("returns the colony ids that name the selected empire as owner, and no others", () => {
    const state = createUniverse("standings-pick", "Ada", false)
    const owner = state.empires.find((empire) => !empire.isPlayer)!
    const other = state.empires.find((empire) => !empire.isPlayer && empire.id !== owner.id)!
    const home = owner.colonies[0]!
    const moved = other.colonies[0]!
    moved.ownerId = owner.id
    owner.colonies.push({ ...home, id: "not-theirs", ownerId: other.id })
    expect(coloniesOwnedBy(state, owner.id).sort()).toEqual([home.id, moved.id].sort())
  })
})
