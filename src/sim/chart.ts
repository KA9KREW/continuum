import { BODY_LABEL, isColonySite } from "./catalog"
import type { ColonyEconomy } from "./domain"
import { relationBetween } from "./diplomacy/relations"
import { JUMP_PADDING, SURVEY_PADDING, YARD_PADDING, bodyPosition, distance, gatesFor, inRange, playerShip } from "./space"
import type { BodyState, UniverseState } from "./types"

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

function colonyRecord(state: UniverseState, systemId: string, body: BodyState): boolean {
  if (body.colony) return true
  return state.empires.some((empire) => empire.colonies.some((colony) => colony.systemId === systemId && colony.bodyId === body.id))
}

/** Colony-site worlds with no colony record. Unsuitable kinds stay off; settled colonies stay on the other list. */
export function chartUnsettledSites(state: UniverseState): { id: string; name: string; system: string; kind: string }[] {
  const sites: { id: string; name: string; system: string; kind: string }[] = []
  for (const system of state.catalog) {
    for (const stored of system.bodies) {
      const body = state.currentSystemId === system.id ? state.bodies.find((entry) => entry.id === stored.id) ?? stored : stored
      if (!isColonySite(body.kind) || colonyRecord(state, system.id, body)) continue
      sites.push({ id: body.id, name: body.name, system: system.name, kind: BODY_LABEL[body.kind] })
    }
  }
  return sites
}

/** How many colony sites are still open. The count is the unsettled list. */
export function chartOpenSites(state: UniverseState): number {
  return chartUnsettledSites(state).length
}

/** Current system and how many open colony sites the helm list shows. */
export function helmOpenSiteLine(state: UniverseState): string {
  return `${state.systemName} · ${helmUnsettledSites(state).length} open colony sites`
}

/** Select a body in the current system. The target card already reads this id. */
export function selectHelmBody(state: UniverseState, id: string): boolean {
  if (!state.bodies.some((body) => body.id === id)) return false
  state.selectedId = id
  return true
}

/** Unsettled colony sites in the current system, with distance from the ship. */
export function helmUnsettledSites(state: UniverseState): { id: string; name: string; kind: string; distance: number }[] {
  const ship = playerShip(state)
  const here = new Set(state.bodies.map((body) => body.id))
  const rows: { id: string; name: string; kind: string; distance: number }[] = []
  for (const site of chartUnsettledSites(state)) {
    if (!here.has(site.id)) continue
    const body = state.bodies.find((entry) => entry.id === site.id)
    if (!body) continue
    const at = bodyPosition(body, state.universeSeconds)
    rows.push({ id: site.id, name: site.name, kind: site.kind, distance: distance(ship.x, ship.z, at.x, at.z) })
  }
  return rows
}

/** Colonize in survey range. Another system names the system, and the jump target when that gate is in range. */
export function unsettledChoice(state: UniverseState, bodyId: string): "colonize" | "far" | "system" | string | null {
  const site = chartUnsettledSites(state).find((entry) => entry.id === bodyId)
  if (!site) return null
  const system = state.catalog.find((entry) => entry.bodies.some((body) => body.id === bodyId))
  if (!system) return null
  if (system.id !== state.currentSystemId) return laneTarget(state, system.id) ?? "system"
  const body = state.bodies.find((entry) => entry.id === bodyId)
  if (!body || !inRange(state, body, SURVEY_PADDING)) return "far"
  return "colonize"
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

export type ColonyChoice =
  | { kind: "queue"; name: string; system: string; habitat: string; battery: string }
  | { kind: "system"; name: string; system: string; jump?: string }
  | { kind: "attack"; name: string; system: string; habitat: string; battery: string; bombard: boolean; setDown: boolean }
  | { kind: "peace"; name: string; system: string; habitat: string; battery: string; owner: string }

/** Target system id when jump() would take that lane: briefing finished, and the ship inside the same padding. */
function laneTarget(state: UniverseState, systemId: string): string | undefined {
  if (!state.tutorialDone || systemId === state.currentSystemId) return undefined
  const gate = gatesFor(state).find((entry) => entry.id === systemId)
  if (!gate) return undefined
  const ship = playerShip(state)
  if (distance(ship.x, ship.z, gate.x, gate.z) > JUMP_PADDING) return undefined
  return gate.id
}

/** What choosing this colony can open. Out of system, the name and the system, plus Take the lane when that gate is in range. */
export function colonyChoice(state: UniverseState, colony: ColonyEconomy): ColonyChoice {
  const facts = describeColony(state, colony)
  if (colony.systemId !== state.currentSystemId) {
    const jump = laneTarget(state, colony.systemId)
    return jump
      ? { kind: "system", name: facts.name, system: facts.where, jump }
      : { kind: "system", name: facts.name, system: facts.where }
  }
  const detail = { name: facts.name, system: facts.where, habitat: facts.habitat, battery: facts.battery }
  const player = state.empires.find((empire) => empire.isPlayer)
  if (player && colony.ownerId === player.id) return { kind: "queue", ...detail }
  const owner = state.empires.find((empire) => empire.id === colony.ownerId)?.name ?? colony.ownerId
  const outbound = relationBetween(state.relations, "player", colony.ownerId)
  const inbound = relationBetween(state.relations, colony.ownerId, "player")
  const war = outbound?.stance === "war" || inbound?.stance === "war"
  const body = state.bodies.find((entry) => entry.id === colony.bodyId)
  const survey = !!body && inRange(state, body, SURVEY_PADDING)
  const yard = !!body && inRange(state, body, YARD_PADDING)
  const bombard = war && state.tutorialDone && state.view === "helm" && (survey || yard)
  if (bombard || (war && yard)) return { kind: "attack", ...detail, bombard, setDown: yard }
  return { kind: "peace", ...detail, owner }
}

/** Body to select after a row jump lands. A colony id uses that record; an unsettled body id selects itself when it is in the destination system. */
export function arrivedColonyBody(state: UniverseState, colonyId: string): string | null {
  const colony = state.empires.flatMap((empire) => empire.colonies).find((entry) => entry.id === colonyId)
  if (colony) {
    if (colony.systemId !== state.currentSystemId) return null
    if (!state.bodies.some((body) => body.id === colony.bodyId)) return null
    return colony.bodyId
  }
  if (!state.bodies.some((body) => body.id === colonyId)) return null
  return colonyId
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
