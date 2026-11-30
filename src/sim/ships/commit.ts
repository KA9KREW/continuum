import type { ShipDesignDraft } from "../domain"
import type { UniverseState } from "../types"
import { combatHull } from "../combat/volley"
import { deriveDesign } from "./design"

export function commitFitting(state: UniverseState, draft: ShipDesignDraft): boolean {
  const stats = deriveDesign(draft, state.research.known)
  if (!stats.valid) return false
  state.fitting = { id: draft.id, name: draft.name, hullId: draft.hullId, parts: draft.parts.map((part) => ({ ...part })) }
  const player = state.ships.find((ship) => ship.id === state.playerShipId)
  if (player && state.tutorialDone) {
    const hull = combatHull(stats, state.race.shipDefense)
    const ratio = player.hpMax > 0 ? player.hp / player.hpMax : 1
    player.hpMax = hull.hpMax
    player.hp = Math.max(1, Math.min(hull.hpMax, Math.round(hull.hpMax * ratio)))
    player.shieldMax = hull.shieldMax
    player.shield = hull.shield
    player.armor = hull.armor
    player.speed = stats.speed
    player.weapons = stats.weapons.map((weapon) => ({ componentId: weapon.componentId, profile: { ...weapon.profile } }))
  }
  const empire = state.empires.find((entry) => entry.isPlayer)
  if (empire) empire.designs = [state.fitting]
  return true
}
