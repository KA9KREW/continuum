import type { ColonyEconomy } from "./domain"
import type { UniverseState } from "./types"

function bodyOf(state: UniverseState, colony: ColonyEconomy) {
  if (state.currentSystemId === colony.systemId) {
    const live = state.bodies.find((entry) => entry.id === colony.bodyId)
    if (live) return live
  }
  const system = state.catalog.find((entry) => entry.id === colony.systemId)
  return system?.bodies.find((entry) => entry.id === colony.bodyId) ?? null
}

/** One row per settled colony, read from the empire records. Unsettled worlds are omitted. */
export function chartColonyRows(state: UniverseState): string[] {
  const rows: string[] = []
  for (const empire of state.empires) {
    for (const colony of empire.colonies) {
      const system = state.catalog.find((entry) => entry.id === colony.systemId)
      const body = bodyOf(state, colony)
      const name = body?.name ?? colony.bodyId
      const where = system?.name ?? colony.systemId
      const habitat = body?.colony ? String(Math.max(0, Math.round(body.colony.habitatHp))) : "—"
      const armed = (colony.buildings.find((building) => building.id === "missile-base")?.count ?? 0) > 0
      rows.push(`${name} · ${where} · ${empire.name} · habitat ${habitat} · ${armed ? "missile base" : "no battery"}`)
    }
  }
  return rows
}
