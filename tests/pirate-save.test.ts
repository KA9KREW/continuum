import { afterEach, describe, expect, it, vi } from "vitest"
import { createUniverse } from "../src/sim/generate"
import { loadSave, writeSave } from "../src/sim/save"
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

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("destroyed belt pirate save", () => {
  it("omits the dead arm pirate when a save written after the jump is loaded", () => {
    const state = createUniverse("pirate-save", "Ada", false)
    const arm = state.catalog.find((entry) => entry.id.startsWith("arm-"))!
    const pirateId = arm.ships.find((ship) => ship.faction === "pirate")!.id
    const player = playerShip(state)
    const toArm = gatesFor(state).find((gate) => gate.id === arm.id)!
    player.x = toArm.x
    player.z = toArm.z
    state.selectedId = `gate:${arm.id}`
    tick(state, 0.05, jumpIntent)

    const pirate = state.ships.find((ship) => ship.id === pirateId)!
    pirate.hp = 0
    const away = gatesFor(state).find((gate) => gate.id === "home-system")!
    player.x = away.x
    player.z = away.z
    state.selectedId = `gate:${away.id}`
    tick(state, 0.05, jumpIntent)

    const back = gatesFor(state).find((gate) => gate.id === arm.id)!
    player.x = back.x
    player.z = back.z
    state.selectedId = `gate:${back.id}`
    tick(state, 0.05, jumpIntent)

    const bag = new Map<string, string>()
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => {
        bag.set(key, value)
      }
    })
    writeSave(state)
    const loaded = loadSave()
    const stored = loaded?.catalog.find((entry) => entry.id === arm.id)?.ships ?? []
    const ids = [...(loaded?.ships ?? []), ...stored].map((ship) => ship.id)
    expect(ids).not.toContain(pirateId)
  })
})
