import { describe, expect, it } from "vitest"
import { advanceProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import type { ShipState } from "../src/sim/types"

describe("scout order", () => {
  it("moves the launched scout toward the mine target while away, and leaves Long Watch on its heading", () => {
    const state = createUniverse("scout-order", "Ada", false)
    const belt = state.bodies.find((body) => body.kind === "asteroid-belt")!
    belt.surveyed = true
    state.selectedId = belt.id
    const watch = playerShip(state)
    watch.standing = "mine"
    watch.heading = 1.2
    watch.speed = 0
    const at = bodyPosition(belt, state.universeSeconds)
    const scout: ShipState = {
      id: `scout-${state.currentSystemId}`,
      name: `${state.systemName} Scout`,
      hull: "scout",
      faction: "player",
      x: at.x,
      z: at.z + 2000,
      heading: 0,
      speed: 0,
      standing: "hold",
      hp: 40,
      hpMax: 40,
      shield: 0,
      shieldMax: 0,
      armor: 0,
      cooldown: 0
    }
    state.ships.push(scout)
    const before = Math.hypot(scout.x - at.x, scout.z - at.z)
    advanceProduction(state, 60)
    const later = bodyPosition(belt, state.universeSeconds)
    const after = Math.hypot(scout.x - later.x, scout.z - later.z)
    expect(after).toBeLessThan(before)
    expect(watch.heading).toBe(1.2)
    expect(watch.id).toBe("player")
    expect(scout.hull).toBe("scout")
    expect(state.ships.filter((ship) => ship.hull === "scout")).toHaveLength(1)
  })
})