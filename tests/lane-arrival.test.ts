import { describe, expect, it } from "vitest"
import { arrivedColonyBody } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"
import { gatesFor, playerShip } from "../src/sim/space"
import { tick } from "../src/sim/tick"
import type { Intent } from "../src/sim/types"

const jumpIntent: Intent = {
  thrust: 0,
  turn: 0,
  survey: false,
  bombard: false,
  queueScout: false,
  colonize: false,
  jump: true,
  fire: false,
  standing: null,
  toggleMap: false,
  toggleYard: false
}

describe("lane arrival", () => {
  it("selects that colony's body when a jump starts from its row", () => {
    const state = createUniverse("lane-arrival", "Ada", false)
    const colony = state.empires.flatMap((empire) => empire.colonies).find((entry) => entry.systemId !== state.currentSystemId)!
    const gate = gatesFor(state).find((entry) => entry.id === colony.systemId)!
    const ship = playerShip(state)
    ship.x = gate.x
    ship.z = gate.z
    state.selectedId = `gate:${gate.id}`
    tick(state, 0.05, jumpIntent)
    expect(state.currentSystemId).toBe(colony.systemId)
    const bodyId = arrivedColonyBody(state, colony.id)
    if (bodyId) state.selectedId = bodyId
    expect(state.selectedId).toBe(colony.bodyId)
  })
})
