import { describe, expect, it } from "vitest"
import { colonyChoice } from "../src/sim/chart"
import { createUniverse } from "../src/sim/generate"
import { gatesFor, playerShip } from "../src/sim/space"

describe("colony choice", () => {
  it("opens the queue for an owned colony in system and only the system name from another system", () => {
    const state = createUniverse("colony-choice", "Ada", false)
    const home = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    const here = state.catalog.find((system) => system.id === home.systemId)!
    const away = state.catalog.find((system) => system.id !== home.systemId)!
    state.currentSystemId = home.systemId
    expect(colonyChoice(state, home).kind).toBe("queue")
    state.currentSystemId = away.id
    expect(colonyChoice(state, home)).toEqual({ kind: "system", name: here.bodies.find((body) => body.id === home.bodyId)?.name ?? home.bodyId, system: here.name })
  })

  it("offers the existing lane when the player is in range of that system's gate", () => {
    const state = createUniverse("colony-lane", "Ada", false)
    const away = state.empires.flatMap((empire) => empire.colonies).find((colony) => colony.systemId !== state.currentSystemId)!
    const gate = gatesFor(state).find((entry) => entry.id === away.systemId)!
    const ship = playerShip(state)
    ship.x = gate.x
    ship.z = gate.z
    const ready = colonyChoice(state, away)
    expect(ready.kind).toBe("system")
    if (ready.kind === "system") expect(ready.jump).toBe(away.systemId)
    ship.x = 0
    ship.z = 0
    const far = colonyChoice(state, away)
    expect(far).toEqual({ kind: "system", name: ready.kind === "system" ? ready.name : away.bodyId, system: ready.kind === "system" ? ready.system : away.systemId })
  })
})
