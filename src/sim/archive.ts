import type { Empire, Fleet, RaceProfile } from "./domain"
import { createUniverse } from "./generate"
import type { ShipState, UniverseState } from "./types"

export interface ArchiveColony {
  id: string
  ownerId: string
  systemId: string
  bodyId: string
}

/** A flown copy of one expedition. The catalog is rebuilt from the seed. */
export interface ArchiveSnapshot {
  seed: string
  universeTime: number
  commander: string
  race: RaceProfile
  systemId: string
  ship: ShipState
  empires: Empire[]
  colonies: ArchiveColony[]
  fleets: Fleet[]
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function takeArchive(state: UniverseState): ArchiveSnapshot {
  const ship = state.ships.find((entry) => entry.id === state.playerShipId) ?? state.ships[0]
  const empires = clone(state.empires)
  const colonies = empires.flatMap((empire) =>
    empire.colonies.map((colony) => ({
      id: colony.id,
      ownerId: colony.ownerId,
      systemId: colony.systemId,
      bodyId: colony.bodyId
    }))
  )
  const fleets = empires.flatMap((empire) => empire.fleets)
  return {
    seed: state.seed,
    universeTime: state.universeSeconds,
    commander: state.commander,
    race: clone(state.race),
    systemId: state.currentSystemId,
    ship: clone(ship!),
    empires,
    colonies,
    fleets
  }
}

export function parseArchive(raw: string): ArchiveSnapshot | null {
  try {
    const parsed = JSON.parse(raw) as ArchiveSnapshot
    if (!parsed || typeof parsed.seed !== "string" || typeof parsed.universeTime !== "number") return null
    if (!parsed.commander || !parsed.race || !parsed.systemId || !parsed.ship) return null
    if (!Array.isArray(parsed.empires) || !Array.isArray(parsed.colonies) || !Array.isArray(parsed.fleets)) return null
    return parsed
  } catch {
    return null
  }
}

function sit(state: UniverseState, systemId: string, ship: ShipState): void {
  const system = state.catalog.find((entry) => entry.id === systemId) ?? state.catalog[0]
  if (!system) return
  const player = state.ships.find((entry) => entry.id === state.playerShipId)
  if (player) {
    player.name = ship.name
    player.x = ship.x
    player.z = ship.z
    player.heading = ship.heading
    player.speed = ship.speed
    player.standing = ship.standing
    player.hp = ship.hp
    player.hpMax = ship.hpMax
    player.shield = ship.shield
    player.shieldMax = ship.shieldMax
    player.armor = ship.armor
  }
  state.currentSystemId = system.id
  state.systemName = system.name
  state.star = system.star
  state.bodies = system.bodies
  state.ships = [...system.ships.filter((entry) => entry.id !== state.playerShipId), ...(player ? [player] : [])]
}

/** Rebuild the seeded galaxy and lay the archived records on it. The result is offline. */
export function bootArchive(archive: ArchiveSnapshot): UniverseState {
  const state = createUniverse(archive.seed, archive.commander, false, archive.race)
  state.universeSeconds = archive.universeTime
  state.commander = archive.commander
  for (const empire of state.empires) {
    const saved = archive.empires.find((entry) => entry.id === empire.id)
    if (saved) {
      empire.name = saved.name
      empire.treasury = saved.treasury
      empire.research = clone(saved.research)
      empire.designs = clone(saved.designs)
      empire.colonies = clone(saved.colonies)
    }
    empire.fleets = clone(archive.fleets.filter((fleet) => fleet.empireId === empire.id))
  }
  for (const colony of archive.colonies) {
    for (const empire of state.empires) {
      const row = empire.colonies.find((entry) => entry.id === colony.id)
      if (row) row.ownerId = colony.ownerId
    }
  }
  const player = state.empires.find((empire) => empire.isPlayer)
  if (player) state.research = clone(player.research)
  sit(state, archive.systemId, archive.ship)
  state.awaySince = null
  state.offline = true
  return state
}
