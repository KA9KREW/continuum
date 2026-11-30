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

function describeColony(state: UniverseState, colony: ColonyEconomy) {
  const system = state.catalog.find((entry) => entry.id === colony.systemId)
  const body = bodyOf(state, colony)
  const armed = (colony.buildings.find((building) => building.id === "missile-base")?.count ?? 0) > 0
  return {
    name: body?.name ?? colony.bodyId,
    where: system?.name ?? colony.systemId,
    habitat: body?.colony ? String(Math.max(0, Math.round(body.colony.habitatHp))) : "—",
    battery: armed ? "missile base" : "no battery"
  }
}

/** One row per settled colony, read from the empire records. Unsettled worlds are omitted. */
export function chartColonyRows(state: UniverseState): string[] {
  const rows: string[] = []
  for (const empire of state.empires) {
    for (const colony of empire.colonies) {
      const facts = describeColony(state, colony)
      rows.push(`${facts.name} · ${facts.where} · ${empire.name} · habitat ${facts.habitat} · ${facts.battery}`)
    }
  }
  return rows
}

/** Colony ids whose record names this empire as owner. */
export function coloniesOwnedBy(state: UniverseState, empireId: string): string[] {
  const ids: string[] = []
  for (const empire of state.empires) {
    for (const colony of empire.colonies) {
      if (colony.ownerId === empireId) ids.push(colony.id)
    }
  }
  return ids
}

/** Name, system, habitat, and battery for the colonies that record names as owner. */
export function ownedColonyLines(state: UniverseState, empireId: string): string[] {
  const lines: string[] = []
  for (const empire of state.empires) {
    for (const colony of empire.colonies) {
      if (colony.ownerId !== empireId) continue
      const facts = describeColony(state, colony)
      lines.push(`${facts.name} · ${facts.where} · habitat ${facts.habitat} · ${facts.battery}`)
    }
  }
  return lines
}
