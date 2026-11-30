import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { applyHit, createBattle, spawnCombatant, stepBattle, simulateBattle, weaponCanBear } from "../src/sim/combat/battle"
import { deriveDesign } from "../src/sim/ships/design"
import type { BattleSpawn } from "../src/sim/domain"

function spawn(id: string, empireId: string, x: number, defense = 1): BattleSpawn {
  return {
    id,
    name: id,
    empireId,
    x,
    z: 0,
    heading: x < 0 ? 0 : Math.PI,
    design: deriveDesign(POINT_FRIGATE, []),
    shipAttack: 1,
    shipDefense: defense
  }
}

describe("combat", () => {
  it("hits shields before structure, respects bearing, retreats under a quarter, and repeats a seed", () => {
    const ship = spawnCombatant(spawn("a", "player", 0))
    ship.shield = 20
    ship.shieldMax = 20
    const structure = ship.structure
    applyHit(ship, { damage: 10, damageType: "energy", shieldMod: 1, armorMod: 1 }, 0.9)
    expect(ship.shield).toBe(10)
    expect(ship.structure).toBe(structure)

    const attacker = spawnCombatant(spawn("gun", "player", 0))
    attacker.heading = 0
    const ahead = spawnCombatant(spawn("far", "pirate", 0))
    ahead.z = 100
    const behind = spawnCombatant(spawn("back", "pirate", 0))
    behind.z = -20
    const profile = attacker.mounts[0]
    const weapon = deriveDesign(POINT_FRIGATE, []).weapons[0]!.profile
    expect(weaponCanBear(attacker, ahead, weapon, profile!.arcCenter, profile!.arcWidth)).toBe(false)
    expect(weaponCanBear(attacker, behind, weapon, profile!.arcCenter, profile!.arcWidth)).toBe(false)

    const wounded = createBattle(3, [spawn("w", "player", -20), spawn("e", "pirate", 20)])
    wounded.ships[0]!.structure = wounded.ships[0]!.structureMax * 0.2
    stepBattle(wounded, [], 0.05)
    expect(wounded.ships[0]!.order.kind).toBe("retreat")

    const hardy = spawnCombatant(spawn("hardy", "player", 0, 2))
    expect(hardy.structure).toBe(spawnCombatant(spawn("soft", "player", 0, 1)).structure * 2)

    const held = createBattle(5, [spawn("h", "player", 0)])
    held.ships[0]!.order = { kind: "hold" }
    held.ships[0]!.powerRatio = 0.5
    held.ships[0]!.mounts[0]!.timer = 1
    stepBattle(held, [], 0.05)
    expect(held.ships[0]!.mounts[0]!.timer).toBeCloseTo(0.975)

    const left = simulateBattle(createBattle(9, [spawn("l", "player", -40), spawn("r", "pirate", 40)]), 2)
    const right = simulateBattle(createBattle(9, [spawn("l", "player", -40), spawn("r", "pirate", 40)]), 2)
    expect(JSON.stringify(left)).toBe(JSON.stringify(right))
  })
})
