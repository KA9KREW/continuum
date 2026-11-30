import { buildingById } from "./content/buildings"
import { creditGarrison } from "./colony/garrison"
import { raceById } from "./content/races"
import { techById } from "./content/techs"
import { stepColony } from "./colony/economy"
import { TECH_FIELDS, type Empire } from "./domain"
import { stepEmpires, yardEmpire } from "./empire/strategic"
import { stepHold, stepOrder, stepPatrol } from "./orders"
import { playerShip } from "./space"
import { deriveDesign } from "./ships/design"
import type { UniverseState } from "./types"

const SLICE_SECONDS = 60
/** One return cannot apply more than a stale save's whole gap. */
export const AWAY_CAP_SECONDS = 8 * 60 * 60

function sheetsFor(state: UniverseState) {
  const sheets = []
  for (const system of state.catalog) {
    for (const body of system.bodies) {
      sheets.push({
        systemId: system.id,
        bodyId: body.id,
        kind: body.kind,
        minerals: body.minerals,
        habitability: body.habitability,
        radius: body.radius
      })
    }
  }
  return sheets
}

function pushLog(state: UniverseState, text: string): void {
  state.log.unshift(text)
  if (state.log.length > 4) state.log.length = 4
}

/** Research, colony stockpiles, and paid yard jobs. Ships and the flight clock stay put. */
export function runProduction(state: UniverseState, step: number): void {
  if (step <= 0) return
  const playerEmpire = state.empires.find((empire) => empire.isPlayer)
  const queued = playerEmpire?.colonies.flatMap((colony) => colony.queue.filter((job) => job.kind === "ship").map((job) => ({ colonyId: colony.id, id: job.id }))) ?? []
  const troops = playerEmpire?.colonies.flatMap((colony) => colony.queue.filter((job) => job.kind === "garrison").map((job) => ({ colonyId: colony.id, id: job.id, systemId: colony.systemId, bodyId: colony.bodyId }))) ?? []
  const builder = yardEmpire(state.empires)
  const yardShips = builder?.colonies[0]?.queue.filter((job) => job.kind === "ship").map((job) => ({ id: job.id, targetId: job.targetId })) ?? []
  const stepped = stepEmpires(state.empires, state.relations, sheetsFor(state), step, (empire) => (empire.isPlayer ? state.race : raceById(empire.raceId)))
  state.empires = stepped.empires
  state.relations = stepped.relations
  const ruled = state.empires.find((empire) => empire.isPlayer)
  if (ruled) {
    state.research = ruled.research
    for (const job of queued) {
      const colony = ruled.colonies.find((entry) => entry.id === job.colonyId)
      if (!colony || colony.queue.some((entry) => entry.id === job.id)) continue
      commissionFleetmate(state, ruled)
    }
    for (const job of troops) {
      const colony = ruled.colonies.find((entry) => entry.id === job.colonyId)
      if (!colony || colony.queue.some((entry) => entry.id === job.id)) continue
      creditGarrison(state, job.systemId, job.bodyId)
    }
  }
  const built = state.empires.find((empire) => empire.id === builder?.id)
  const home = built?.colonies[0]
  if (!built || !home) return
  const left = new Set(home.queue.map((job) => job.id))
  for (const job of yardShips) {
    if (left.has(job.id)) continue
    const fleet = built.fleets[0]
    if (!fleet) continue
    const group = fleet.ships.find((ship) => ship.designId === job.targetId)
    if (group) group.count += 1
    else fleet.ships.push({ designId: job.targetId, count: 1 })
  }
}

function commissionFleetmate(state: UniverseState, empire: Empire): void {
  const design = deriveDesign(state.fitting, state.research.known)
  if (!design.valid) {
    pushLog(state, `${state.fitting.name} stayed on the ways. The fitting is illegal.`)
    return
  }
  const hullId = state.fitting.hullId
  let fleet = empire.fleets[0]
  if (!fleet) {
    fleet = {
      id: "player-fleet",
      empireId: empire.id,
      systemId: state.currentSystemId,
      ships: [],
      order: "defend",
      posture: "hold",
      targetSystemId: null,
      elapsed: 0
    }
    empire.fleets.push(fleet)
  }
  const group = fleet.ships.find((ship) => ship.designId === hullId)
  if (group) group.count += 1
  else fleet.ships.push({ designId: hullId, count: 1 })
  pushLog(state, `${state.fitting.name} joined the fleet.`)
}

export function advanceProduction(state: UniverseState, seconds: number): number {
  const total = Math.min(AWAY_CAP_SECONDS, Math.max(0, seconds))
  let left = total
  while (left > 0) {
    const step = Math.min(SLICE_SECONDS, left)
    runProduction(state, step)
    keepAwayOrder(state, step)
    keepScoutOrder(state, step)
    if (state.tutorialDone) accrueSurfaceIndustry(state, step)
    left -= step
  }
  if (total >= 1) pushLog(state, "Colonies and research kept working while the seat was empty.")
  return total
}

/** Speed on the committed fitting. An uncommitted or engineless design keeps the seated cruise. */
function committedPatrolSpeed(state: UniverseState): number {
  const design = deriveDesign(state.fitting, state.research.known)
  if (!design.valid || design.speed <= 0) return 10
  return design.speed
}

/** Hold or Patrol keeps the movement it already has in flight. Mine stays put. No new fight. */
function keepAwayOrder(state: UniverseState, step: number): void {
  if (!state.tutorialDone || step <= 0) return
  const ship = playerShip(state)
  if (ship.standing === "hold") stepHold(ship, step)
  else if (ship.standing === "patrol") stepPatrol(ship, step, committedPatrolSpeed(state))
}

/** The industry rate on the colony card. Scout and Found colony spend this same number. */
export function accrueSurfaceIndustry(state: UniverseState, step: number): void {
  if (step <= 0) return
  for (const system of state.catalog) {
    for (const body of system.bodies) {
      const colony = body.colony
      if (!colony) continue
      colony.industry += (colony.ratePerMinute / 60) * step
    }
  }
}

/** The launched scout keeps the helm order, including Mine. No scout is spawned here. */
function keepScoutOrder(state: UniverseState, step: number): void {
  if (!state.tutorialDone || step <= 0) return
  const scout = state.ships.find((ship) => ship.hull === "scout" && ship.id === `scout-${state.currentSystemId}`)
  if (!scout) return
  scout.standing = playerShip(state).standing
  stepOrder(state, scout, step)
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return "no output"
  if (seconds <= 0) return "on return"
  return formatElapsed(seconds)
}

export function formatElapsed(seconds: number): string {
  const span = Math.max(0, Math.ceil(seconds))
  const hours = Math.floor(span / 3600)
  const minutes = Math.floor((span % 3600) / 60)
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m`
  return `${span}s`
}

export interface AwayBrief {
  raceName: string
  research: string
  researchEta: string
  queue: string
  queueEta: string
}

function playerColony(state: UniverseState) {
  return state.empires.find((empire) => empire.isPlayer)?.colonies[0] ?? null
}

export function yardIndustryPerSecond(state: UniverseState): number {
  return outputPerSecond(state).industry
}

export function colonyIndustryPerSecond(state: UniverseState, colony: NonNullable<ReturnType<typeof playerColony>>): number {
  return outputPerSecond(state, colony).industry
}

function outputPerSecond(state: UniverseState, colony = playerColony(state)): { industry: number; research: number } {
  if (!colony) return { industry: 0, research: 0 }
  let site = null
  for (const system of state.catalog) {
    if (system.id !== colony.systemId) continue
    const body = system.bodies.find((entry) => entry.id === colony.bodyId)
    if (!body) break
    site = { kind: body.kind, minerals: body.minerals, habitability: body.habitability, radius: body.radius }
  }
  if (!site) return { industry: 0, research: 0 }
  const probed = stepColony(colony, state.race, site, 60)
  return { industry: probed.output.industry / 60, research: probed.output.research / 60 }
}

function share(state: UniverseState, field: (typeof TECH_FIELDS)[number]): number {
  const sum = TECH_FIELDS.reduce((total, key) => total + Math.max(0, state.research.weights[key] ?? 0), 0)
  if (sum <= 0) return 1 / TECH_FIELDS.length
  return Math.max(0, state.research.weights[field] ?? 0) / sum
}

/** Status for the empty seat. Elapsed time is wall clock already owed, capped at eight hours. */
export function awayBrief(state: UniverseState, elapsedSeconds: number): AwayBrief {
  const owed = Math.min(AWAY_CAP_SECONDS, Math.max(0, elapsedSeconds))
  const rates = outputPerSecond(state)
  const colony = playerColony(state)
  const selected = TECH_FIELDS.map((field) => {
    const id = state.research.selected[field]
    const tech = id ? techById(id) : null
    return tech ? { field, tech } : null
  }).filter((entry) => entry != null)
  const current = selected.slice().sort((a, b) => (state.research.progress[b.tech.id] ?? 0) - (state.research.progress[a.tech.id] ?? 0))[0]
  let research = state.research.idle
    ? "No project selected."
    : "No project selected. The next open technology starts on return."
  let researchEta = "—"
  if (current) {
    const bonus = state.race.research * (state.race.lucky ? 1.05 : 1)
    const perSecond = rates.research * share(state, current.field) * bonus
    const have = state.research.progress[current.tech.id] ?? 0
    const remaining = Math.max(0, current.tech.cost - have)
    const eta = perSecond > 0 ? remaining / perSecond - owed : Number.POSITIVE_INFINITY
    research = `${current.tech.name} · ${Math.floor(have)}/${current.tech.cost}`
    researchEta = formatDuration(eta)
  }
  const job = colony?.queue[0]
  let queue = "The ways are clear."
  let queueEta = "—"
  if (job && colony) {
    const named = job.kind === "garrison" ? "Garrison" : job.kind === "building" ? (buildingById(job.targetId)?.name ?? job.targetId) : state.fitting.name
    const need = Math.max(0, job.cost - job.spent - colony.stockpile.industry)
    const eta = rates.industry > 0 ? need / rates.industry - owed : Number.POSITIVE_INFINITY
    queue = `${named} · ${Math.floor(job.spent)}/${job.cost}`
    queueEta = formatDuration(eta)
  }
  return { raceName: state.race.name, research, researchEta, queue, queueEta }
}
