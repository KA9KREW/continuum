import { describe, expect, it } from "vitest"
import { arrivedColonyBody, chartUnsettledSites } from "../src/sim/chart"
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

describe("unsettled arrival", () => {
  it("selects that body when a jump starts from its row", () => {
    const state = createUniverse("unsettled-arrival", "Ada", false)
    const site = chartUnsettledSites(state).find((entry) => {
      const home = state.catalog.find((system) => system.bodies.some((body) => body.id === entry.id))
      return home && home.id !== state.currentSystemId
    })!
    const system = state.catalog.find((entry) => entry.bodies.some((body) => body.id === site.id))!
    const gate = gatesFor(state).find((entry) => entry.id === system.id)!
    const ship = playerShip(state)
    ship.x = gate.x
    ship.z = gate.z
    state.selectedId = `gate:${gate.id}`
    tick(state, 0.05, jumpIntent)
    const bodyId = arrivedColonyBody(state, site.id)
    if (bodyId) state.selectedId = bodyId
    expect(state.selectedId).toBe(site.id)
  })
})
