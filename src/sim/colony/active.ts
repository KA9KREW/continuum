import type { ColonyEconomy } from "../domain"
import type { UniverseState } from "../types"

/** The colony the commander has selected, or the home colony. */
export function activeColony(state: UniverseState): ColonyEconomy | null {
  const colonies = state.empires.find((empire) => empire.isPlayer)?.colonies ?? []
  const selected = colonies.find((colony) => colony.bodyId === state.selectedId)
  return selected ?? colonies[0] ?? null
}
