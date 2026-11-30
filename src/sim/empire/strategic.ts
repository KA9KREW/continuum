import type { ColonySheet, Empire, Fleet, PlayerPosture, RaceProfile, Relation, ShipDesignDraft, Stance, TechField } from "../domain"
import { buildingById } from "../content/buildings"
import { POINT_FRIGATE, RAIDER } from "../content/examples"
import { raceById } from "../content/races"
import { stepColony } from "../colony/economy"
import { desireWar, driftRelations, setStance } from "../diplomacy/relations"
import { availableTechs, investResearch, selectProject } from "../research/engine"
import { deriveDesign } from "../ships/design"

export interface EmpireStep {
  empires: Empire[]
  relations: Relation[]
  events: string[]
}

function cloneEmpire(empire: Empire): Empire {
  return {
    ...empire,
    research: {
      known: [...empire.research.known],
      progress: { ...empire.research.progress },
      selected: { ...empire.research.selected },
      weights: { ...empire.research.weights },
      ...(empire.research.idle ? { idle: true } : {})
    },
    colonies: empire.colonies.map((colony) => ({
      ...colony,
      allocation: { ...colony.allocation },
      stockpile: { ...colony.stockpile },
      buildings: colony.buildings.map((entry) => ({ ...entry })),
      queue: colony.queue.map((job) => ({ ...job }))
    })),
    designs: empire.designs.map((design) => ({ ...design, parts: design.parts.map((part) => ({ ...part })) })),
    fleets: empire.fleets.map((fleet) => ({ ...fleet, ships: fleet.ships.map((ship) => ({ ...ship })) }))
  }
}

/** One legal project. After Laser Cannon, the player's next tech stays in physics. */
function nextProject(research: Empire["research"], race: RaceProfile) {
  const open = availableTechs(research, race)
  if (research.known.includes("physics-laser-cannon")) {
    const physics = open.find((tech) => tech.field === "physics")
    if (physics) return physics
  }
  return open[0] ?? null
}

function personalityField(personality: Empire["personality"]): TechField {
  switch (personality) {
    case "science": return "computers"
    case "trade": return "sociology"
    case "honor": return "force-fields"
    case "erratic": return "power"
    case "warlord": return "physics"
  }
}

/** The first legal tech in the field that personality studies. Finished techs stay known. */
function nextPersonalityProject(research: Empire["research"], race: RaceProfile, personality: Empire["personality"]) {
  const field = personalityField(personality)
  return availableTechs(research, race).find((tech) => tech.field === field) ?? null
}

/** The one CPU whose home colony shares the player yard clock. */
export function yardEmpire<T extends { isPlayer: boolean; personality: string }>(empires: readonly T[]): T | null {
  const cpu = empires.filter((empire) => !empire.isPlayer)
  return cpu.find((empire) => empire.personality === "warlord") ?? cpu[0] ?? null
}

function legalHull(empire: Empire): ShipDesignDraft | null {
  const known = empire.research.known
  if (deriveDesign(RAIDER, known).valid) return RAIDER
  const own = empire.designs.find((design) => deriveDesign(design, known).valid)
  if (own) return own
  if (deriveDesign(POINT_FRIGATE, known).valid) return POINT_FRIGATE
  return null
}

/** The home colony queues a missile base when it has none. */
export function seedBatteryJob(empire: Empire): void {
  const colony = empire.colonies[0]
  if (!colony || colony.queue.length > 0) return
  const armed = colony.buildings.some((building) => building.id === "missile-base" && building.count > 0)
  if (armed) return
  const base = buildingById("missile-base")
  if (!base) return
  colony.queue.push({
    id: `${empire.id}-battery`,
    kind: "building",
    targetId: base.id,
    cost: base.cost,
    spent: 0,
    duration: 1,
    elapsed: 0
  })
}

/** One catalog job on the yard empire's home colony. A missile base if it has none, otherwise one legal hull. */
export function seedYardJob(empire: Empire): void {
  seedBatteryJob(empire)
  const colony = empire.colonies[0]
  if (!colony || colony.queue.length > 0) return
  const draft = legalHull(empire)
  if (!draft) return
  colony.queue.push({
    id: `${empire.id}-hull`,
    kind: "ship",
    targetId: draft.id,
    cost: deriveDesign(draft, empire.research.known).cost,
    spent: 0,
    duration: 1,
    elapsed: 0
  })
}

export function stepEmpires(
  empires: readonly Empire[],
  relations: readonly Relation[],
  sheets: readonly ColonySheet[],
  dtSeconds: number,
  raceOf: (empire: Empire) => RaceProfile | null = (empire) => raceById(empire.raceId)
): EmpireStep {
  const events: string[] = []
  let nextRelations = driftRelations(relations, dtSeconds)
  const nextEmpires = empires.map((empire) => {
    const copy = cloneEmpire(empire)
    const race = raceOf(copy)
    if (!race) return copy
    let researchPoints = 0
    copy.colonies = copy.colonies.map((colony, index) => {
      const onClock = copy.isPlayer || index === 0
      if (!onClock) return colony
      const sheet = sheets.find((entry) => entry.systemId === colony.systemId && entry.bodyId === colony.bodyId)
      if (!sheet) return colony
      const ticked = stepColony(colony, race, sheet, dtSeconds)
      researchPoints += ticked.output.research
      if (ticked.output.industry > 0) events.push(`${copy.name} industry advanced on ${colony.bodyId}.`)
      return ticked.colony
    })
    if (copy.isPlayer) {
      if (!copy.research.idle && !Object.values(copy.research.selected).some(Boolean)) {
        const nextTech = nextProject(copy.research, race)
        if (nextTech) copy.research = selectProject(copy.research, nextTech.id, race)
      }
    } else {
      const field = personalityField(copy.personality)
      for (const key of Object.keys(copy.research.selected) as TechField[]) {
        if (key !== field) delete copy.research.selected[key]
      }
      const chosen = copy.research.selected[field]
      if (!chosen || copy.research.known.includes(chosen)) {
        delete copy.research.selected[field]
        const nextTech = nextPersonalityProject(copy.research, race, copy.personality)
        if (nextTech) copy.research = selectProject(copy.research, nextTech.id, race)
      }
    }
    if (researchPoints > 0) {
      const invested = investResearch(copy.research, researchPoints, race)
      copy.research = invested.state
      for (const tech of invested.discovered) events.push(`${copy.name} discovered ${tech.name}.`)
    }
    return copy
  })

  for (const empire of nextEmpires) {
    if (empire.isPlayer) continue
    for (const other of nextEmpires) {
      if (other.id === empire.id) continue
      const standing = nextRelations.find((entry) => entry.from === empire.id && entry.to === other.id)
      if (!standing || standing.stance === "war") continue
      if (desireWar(empire.personality, standing.score, 1)) {
        nextRelations = setStance(nextRelations, empire.id, other.id, "war")
        events.push(`${empire.name} declares war on ${other.name}.`)
      }
    }
  }

  for (const empire of nextEmpires) stepFleet(empire, nextEmpires, nextRelations, dtSeconds, events)

  return { empires: nextEmpires, relations: nextRelations, events }
}

const TRANSIT_SECONDS = 90

function homeOf(empire: Empire): string | null {
  return empire.colonies[0]?.systemId ?? null
}

function hostileHome(empire: Empire, others: readonly Empire[], relations: readonly Relation[]): string | null {
  for (const other of others) {
    if (other.id === empire.id) continue
    const standing = relations.find((entry) => entry.from === empire.id && entry.to === other.id)
    if (!standing || !desireWar(empire.personality, standing.score, 1)) continue
    const home = homeOf(other)
    if (home) return home
  }
  return null
}

function stanceWithPlayer(empire: Empire, relations: readonly Relation[]): Stance | null {
  const standing = relations.find((entry) => (entry.from === empire.id && entry.to === "player") || (entry.from === "player" && entry.to === empire.id))
  return standing?.stance ?? null
}

/** Hold stays in the current system. Stay home defends the colony. Follow waits for the next lane. */
export function orderPlayerFleet(fleet: Fleet, posture: PlayerPosture, currentSystemId: string, homeSystemId: string): void {
  fleet.posture = posture
  fleet.order = "defend"
  fleet.targetSystemId = null
  fleet.elapsed = 0
  if (posture === "home") fleet.systemId = homeSystemId
  else if (posture === "hold") fleet.systemId = currentSystemId
}

/** Same defend placement as hold, aimed at a named system. */
export function sendPlayerFleet(fleet: Fleet, systemId: string): void {
  orderPlayerFleet(fleet, "hold", systemId, systemId)
}

/** A following fleet arrives in the system the commander just entered. */
export function catchPlayerFollow(empire: Empire, systemId: string): void {
  if (!empire.isPlayer) return
  for (const fleet of empire.fleets) {
    if (fleet.posture !== "follow") continue
    fleet.systemId = systemId
    fleet.order = "defend"
    fleet.targetSystemId = null
    fleet.elapsed = 0
  }
}

/** Standings war sends the neighbor in. Every other stance recalls the fleet home. */
export function orderFleetForStance(empire: Empire, stance: Stance, currentSystemId: string): void {
  if (empire.isPlayer) return
  const home = homeOf(empire)
  for (const fleet of empire.fleets) {
    if (stance === "war") {
      fleet.order = "raid"
      fleet.targetSystemId = currentSystemId
      fleet.systemId = currentSystemId
      fleet.elapsed = 0
      continue
    }
    fleet.order = "defend"
    fleet.targetSystemId = null
    fleet.elapsed = 0
    if (home) fleet.systemId = home
  }
}

function stepFleet(empire: Empire, others: readonly Empire[], relations: readonly Relation[], dtSeconds: number, events: string[]): void {
  if (empire.isPlayer) return
  const home = homeOf(empire)
  if (!home) return
  const treaty = stanceWithPlayer(empire, relations)
  const recalled = treaty != null && treaty !== "war"
  for (const fleet of empire.fleets) {
    if (fleet.order === "raid" || fleet.order === "invade" || fleet.order === "patrol") {
      sail(fleet, dtSeconds, empire.name, events)
      continue
    }
    const restless = empire.personality === "warlord" || empire.personality === "erratic"
    if (recalled || !restless) {
      fleet.order = "defend"
      fleet.targetSystemId = null
      fleet.elapsed = 0
      continue
    }
    if (fleet.order === "defend") {
      if (fleet.systemId !== home) continue
      const hated = hostileHome(empire, others, relations)
      const playerHome = homeOf(others.find((entry) => entry.isPlayer) ?? empire)
      const neighbor = hated ?? (empire.personality === "warlord" ? playerHome : null)
      if (!neighbor || neighbor === fleet.systemId) continue
      fleet.order = empire.personality === "warlord" ? "raid" : "patrol"
      fleet.targetSystemId = neighbor
      fleet.elapsed = 0
    }
    sail(fleet, dtSeconds, empire.name, events)
  }
}

function sail(fleet: Fleet, dtSeconds: number, name: string, events: string[]): void {
  if (!fleet.targetSystemId) return
  fleet.elapsed += Math.max(0, dtSeconds)
  if (fleet.elapsed < TRANSIT_SECONDS) return
  const arrived = fleet.targetSystemId
  fleet.systemId = arrived
  fleet.order = "defend"
  fleet.targetSystemId = null
  fleet.elapsed = 0
  events.push(`${name} fleet holds in ${arrived}.`)
}
