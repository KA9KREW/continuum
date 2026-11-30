import { describe, expect, it } from "vitest"
import { isColonySite } from "../src/sim/catalog"
import { colonyBattery, stepLocalFight } from "../src/sim/combat/encounter"
import { foundOutpost } from "../src/sim/empire/generate"
import { createUniverse } from "../src/sim/generate"
import { homeBody } from "../src/sim/space"

describe("founded colony", () => {
  it("includes that colony's battery in its system and not in a fight elsewhere", () => {
    const state = createUniverse("outpost-seed", "Ada", false)
    const player = state.empires.find((entry) => entry.isPlayer)!
    const home = homeBody(state)
    if (home.colony) home.colony.garrison = 0
    const away = state.catalog.find((system) => system.id !== state.currentSystemId)!
    const site = away.bodies.find((body) => isColonySite(body.kind))!
    site.colony = { industry: 0, ratePerMinute: 14, habitatHp: 80, habitatMax: 80, garrison: 2, build: null }
    foundOutpost(player, away.id, site.id)
    player.colonies.find((colony) => colony.bodyId === site.id)!.buildings.push({ id: "missile-base", count: 1 })
    const enemy = state.empires.find((entry) => !entry.isPlayer && entry.fleets[0])!
    enemy.fleets[0]!.order = "raid"
    enemy.fleets[0]!.systemId = away.id
    state.currentSystemId = away.id
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toEqual({ id: "battery-home", empireId: "player" })
    state.currentSystemId = player.colonies[0]!.systemId
    enemy.fleets[0]!.systemId = state.currentSystemId
    stepLocalFight(state, 0.05, false)
    expect(colonyBattery(state)).toBeNull()
  })
})
