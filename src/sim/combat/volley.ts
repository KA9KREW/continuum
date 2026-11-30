import type { DesignStats } from "../domain"
import type { ShipState } from "../types"
import { applyHit, spawnCombatant, weaponCanBear } from "./battle"

export function combatHull(design: DesignStats, defense: number) {
  const hp = Math.max(1, Math.round(design.structure * defense))
  const shield = design.shield * defense
  return { hp, hpMax: hp, shield, shieldMax: shield, armor: design.armor * defense }
}

export function resolveShot(attacker: ShipState, defender: ShipState, design: DesignStats, attack: number, defense: number): "miss" | "hit" | "kill" {
  const weapon = design.weapons[0]
  if (!design.valid || !weapon || attacker.cooldown > 0) return "miss"
  const gunner = spawnCombatant({
    id: attacker.id,
    name: attacker.name,
    empireId: attacker.faction,
    x: attacker.x,
    z: attacker.z,
    heading: attacker.heading,
    design,
    shipAttack: attack,
    shipDefense: defense
  })
  gunner.heading = attacker.heading
  const shell = spawnCombatant({
    id: defender.id,
    name: defender.name,
    empireId: defender.faction,
    x: defender.x,
    z: defender.z,
    heading: defender.heading,
    design: { ...design, weapons: [], structure: defender.hpMax, shield: defender.shieldMax, armor: defender.armor, shieldRegen: 0 },
    shipAttack: 1,
    shipDefense: 1
  })
  shell.structure = defender.hp
  shell.structureMax = Math.max(1, defender.hpMax)
  shell.shield = defender.shield
  shell.shieldMax = defender.shieldMax
  shell.armor = defender.armor
  if (!weaponCanBear(gunner, shell, weapon.profile, 0, weapon.profile.arc)) return "miss"
  applyHit(shell, weapon.profile, 0.99)
  attacker.cooldown = weapon.profile.cooldown
  defender.hp = Math.max(0, shell.structure)
  defender.shield = Math.max(0, shell.shield)
  defender.armor = Math.max(0, shell.armor)
  return defender.hp <= 0 ? "kill" : "hit"
}
