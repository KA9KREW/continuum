import type { ColonyEconomy } from "../domain"
import { findBody, homeBody } from "../space"
import type { BodyState, UniverseState } from "../types"

/** One trooper, paid from the colony industry stockpile like any other yard job. */
export const GARRISON_COST = 20

/** The world the colony card is showing, when that world has a colony record. */
export function cardColony(state: UniverseState): BodyState | null {
  const home = homeBody(state)
  const selected = findBody(state, state.selectedId)
  const held = selected
    ? state.empires.some((empire) => empire.colonies.some((colony) => colony.systemId === state.currentSystemId && colony.bodyId === selected.id))
    : false
  const colonyBody = selected?.colony
    ? selected
    : held && selected
      ? selected
      : state.bodies.some((body) => body.id === home.id) && (state.view === "yard" || state.selectedId === home.id)
        ? home
        : null
  return colonyBody?.colony ? colonyBody : null
}

/** Queue one garrison on a colony the player owns. Anyone else's colony is refused. */
export function queueGarrison(state: UniverseState, colony: ColonyEconomy): boolean {
  if (!state.tutorialDone) return false
  const player = state.empires.find((empire) => empire.isPlayer)
  if (!player?.colonies.some((entry) => entry.id === colony.id)) return false
  if (colony.stockpile.industry < GARRISON_COST) return false
  colony.queue.push({
    id: `g-${colony.id}-${colony.queue.length}`,
    kind: "garrison",
    targetId: colony.bodyId,
    cost: GARRISON_COST,
    spent: 0,
    duration: 1,
    elapsed: 0
  })
  return true
}

/** Add one to the garrison count the yard defense already reads. */
export function creditGarrison(state: UniverseState, systemId: string, bodyId: string): void {
  const live = state.currentSystemId === systemId ? state.bodies.find((body) => body.id === bodyId) : undefined
  const stored = state.catalog.find((system) => system.id === systemId)?.bodies.find((body) => body.id === bodyId)
  const targets = live && stored && live !== stored ? [live, stored] : [live ?? stored]
  for (const body of targets) {
    if (!body?.colony) continue
    body.colony.garrison += 1
  }
}
