import { describe, expect, it } from "vitest"
import { isColonySite } from "../src/sim/catalog"
import { createUniverse } from "../src/sim/generate"
import { bodyPosition, playerShip } from "../src/sim/space"
import { tick } from "../src/sim/tick"
import type { BodyState, Intent } from "../src/sim/types"

const quiet: Intent = {
  thrust: 0,
  turn: 0,
  survey: false,
  bombard: false,
  queueScout: false,
  colonize: false,
  jump: false,
  fire: false,
  standing: null,
  toggleMap: false,
  toggleYard: false
}

function mineable(body: BodyState): boolean {
  return isColonySite(body.kind) || body.kind === "asteroid-belt"
}

function headingError(ship: { x: number; z: number; heading: number }, body: BodyState, time: number): number {
  const at = bodyPosition(body, time)
  let delta = Math.atan2(at.x - ship.x, at.z - ship.z) - ship.heading
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  return Math.abs(delta)
}

describe("mine order", () => {
  it("steers to a surveyed mineable selection, and otherwise to the richest surveyed site", () => {
    const state = createUniverse("mine-order", "Ada", false)
    const belt = state.bodies.find((body) => body.kind === "asteroid-belt")!
    const chosen = state.bodies.find((body) => body.id === "neighbor")!
    for (const body of state.bodies) {
      if (!mineable(body)) continue
      body.surveyed = true
      body.minerals = 5
    }
    belt.minerals = 100
    chosen.minerals = 40
    const ship = playerShip(state)
    ship.standing = "mine"
    const between = () => {
      const chosenAt = bodyPosition(chosen, state.universeSeconds)
      const beltAt = bodyPosition(belt, state.universeSeconds)
      ship.x = (chosenAt.x + beltAt.x) / 2
      ship.z = (chosenAt.z + beltAt.z) / 2
      ship.speed = 0
      ship.heading = 0
    }

    state.selectedId = chosen.id
    between()
    for (let i = 0; i < 80; i++) tick(state, 0.05, quiet)
    expect(headingError(ship, chosen, state.universeSeconds)).toBeLessThan(headingError(ship, belt, state.universeSeconds))

    state.selectedId = "star"
    between()
    for (let i = 0; i < 80; i++) tick(state, 0.05, quiet)
    expect(headingError(ship, belt, state.universeSeconds)).toBeLessThan(headingError(ship, chosen, state.universeSeconds))
  })
})
