import type { DesignStats, ShipDesignDraft, WeaponProfile } from "../domain"
import { componentById } from "../content/components"
import { hullById } from "../content/hulls"
import { clamp } from "../math"

function bestPlusRest(values: number[]): number {
  if (!values.length) return 0
  const best = Math.max(...values)
  const sum = values.reduce((total, value) => total + value, 0)
  return best + 0.15 * (sum - best)
}

export function deriveDesign(draft: ShipDesignDraft, known: readonly string[]): DesignStats {
  const errors: string[] = []
  const knownSet = new Set(known)
  const hull = hullById(draft.hullId)
  if (!hull) errors.push(`Unknown hull ${draft.hullId}.`)
  else if (hull.techId && !knownSet.has(hull.techId)) errors.push(`Locked hull ${hull.name}.`)

  let spaceUsed = 0
  let extraSpace = 0
  let powerGenerated = 0
  let powerUsed = 0
  let cost = hull?.cost ?? 0
  let armor = 0
  let shield = 0
  let shieldRegen = 0
  let attack = 0
  let ecm = 0
  const speeds: number[] = []
  const accels: number[] = []
  const turns: number[] = []
  const weapons: { componentId: string; profile: WeaponProfile }[] = []
  const specials: { key: string; amount: number }[] = []
  let pd: DesignStats["pd"] = null

  for (const part of draft.parts) {
    const component = componentById(part.componentId)
    if (!component) {
      errors.push(`Unknown module ${part.componentId}.`)
      continue
    }
    if (component.techId && !knownSet.has(component.techId)) errors.push(`Locked module ${component.name}.`)
    spaceUsed += component.size
    cost += component.cost
    if (component.power >= 0) powerGenerated += component.power
    else powerUsed += -component.power
    if (component.armor) armor += component.armor.amount
    if (component.shield) {
      shield += component.shield.capacity
      shieldRegen += component.shield.regen
    }
    if (component.engine) {
      speeds.push(component.engine.speed)
      accels.push(component.engine.accel)
      turns.push(component.engine.turn)
    }
    if (component.computer) {
      attack += component.computer.attack
      ecm += component.computer.ecm
    }
    if (component.weapon) weapons.push({ componentId: component.id, profile: { ...component.weapon } })
    if (component.pd && (!pd || component.pd.damage > pd.damage)) pd = { ...component.pd }
    if (component.special) {
      specials.push({ ...component.special })
      if (component.special.key === "space") extraSpace += component.special.amount
    }
  }

  const spaceMax = (hull?.space ?? 0) + extraSpace
  if (hull && spaceUsed > spaceMax) errors.push(`Fitting uses ${spaceUsed} of ${spaceMax} space.`)
  const powerRatio = powerUsed <= 0 ? 1 : clamp(powerGenerated / powerUsed, 0.45, 1)

  return {
    valid: errors.length === 0,
    errors,
    spaceUsed,
    spaceMax,
    powerGenerated,
    powerUsed,
    powerRatio,
    cost,
    command: hull?.command ?? 0,
    structure: hull?.structure ?? 0,
    armor,
    shield,
    shieldRegen: shieldRegen * powerRatio,
    speed: bestPlusRest(speeds),
    accel: bestPlusRest(accels),
    turn: bestPlusRest(turns) || hull?.turn || 0,
    evasion: hull?.evasion ?? 0,
    attack,
    ecm,
    mass: (hull?.mass ?? 1) + spaceUsed * 0.2,
    pd,
    weapons,
    specials
  }
}
