import { describe, expect, it } from "vitest"
import { bombard } from "../src/sim/combat/encounter"
import { createUniverse } from "../src/sim/generate"
import { readRaid, setRaidSlice } from "../src/sim/raid"
import { bodyPosition, playerShip } from "../src/sim/space"

describe("raid protection", () => {
  it("spares a protected player colony from bombard and leaves that colony open on Saturday", () => {
    const state = createUniverse("raid-shield", "Ada", false)
    const body = state.bodies.find((entry) => entry.id === state.homeBodyId)!
    body.orbitAu = 0
    body.phase = 0
    body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 0, build: null }
    state.selectedId = body.id
    state.view = "helm"
    const at = bodyPosition(body, state.universeSeconds)
    const ship = playerShip(state)
    ship.x = at.x
    ship.z = at.z
    const before = body.colony.habitatHp
    const monday = Date.UTC(2026, 10, 30, 12)
    state.awaySince = monday - 16 * 60 * 1000
    setRaidSlice(state, { nowMs: monday, force: "protected" })
    bombard(state)
    expect(body.colony.habitatHp).toBe(before)

    const saturday = Date.UTC(2026, 10, 28, 12)
    state.awaySince = saturday - 60 * 60 * 1000
    setRaidSlice(state, { nowMs: saturday, force: "clock", armDelaySeconds: 5 })
    const open = readRaid(state)
    expect(open.status).toBe("Open")
    expect(open.reason).toBe("Weekend")
    bombard(state)
    expect(body.colony.habitatHp).toBeLessThan(before)
  })
})
